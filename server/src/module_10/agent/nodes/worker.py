"""Worker node: a deep agent that calls the Bifrost gateway for both its model and its tools.

The agent never talks to a provider or an MCP server directly:
- model: an OpenAI-style client pointed at the gateway (`/openai`); the gateway picks the provider
  and handles fallbacks (see infra/bifrost/config.json);
- tools: discovered from the gateway MCP endpoint (`/mcp`) with an MCP adapter and converted to agent
  tools automatically; which of them an intent may use is decided in config/tool_registry.config
  (the router copies that list into `state["tools"]`).

A deep agent (deepagents) normally brings its own built-in tools (file system, sub-agent, to-do).
The worker must only have the tools of its intent, so a harness profile removes all of them and the
default deep-agent prompt: the system prompt is exactly the skill the intent router chose. One agent
is built per (intent, system prompt, tools) and reused; every request runs async, so many run at once.

File access is blocked, in layers (the library does not allow removing its file system middleware):
1. the file and sub-agent tool names are excluded, so the model is never offered them;
2. a deny-all permission rule for read and write on every path rejects any such call anyway;
3. no disk backend is given, so the agent only has an empty in-memory state, never real files.

Output: the agent's last message is its reply, as plain text, so the provider streams it token by token
(a reply hidden inside a tool call arrives as one block of JSON and cannot be streamed). The status, order
id, ticket id and amount are read from the tool results afterwards (`outcome_from` in core/output.py).

Prompt caching: providers cache the longest identical prefix of a request, so the prompt is ordered
from most to least stable: system prompt (the skill), tools, then the conversation summary, recent
messages and the new message. Nothing customer-specific goes in the system prompt. Cached tokens are
reported in `usage` so you can see whether the provider is caching.

Context compression: once a thread holds more than `compress_after_messages` earlier messages, the
older ones are summarised by the model into `state["summary"]` and removed from the stored messages;
only the last `keep_recent_messages` stay word for word.
"""

import asyncio
import logging
from typing import Any

from deepagents import (
    FilesystemPermission,
    GeneralPurposeSubagentProfile,
    HarnessProfile,
    create_deep_agent,
    register_harness_profile,
)
from langgraph.config import get_stream_writer
from langgraph.constants import TAG_NOSTREAM
from langchain.agents.middleware import ClearToolUsesEdit, ContextEditingMiddleware
from langchain_core.messages import AIMessage, HumanMessage, RemoveMessage, ToolMessage
from langchain_mcp_adapters.client import MultiServerMCPClient
from langchain_openai import ChatOpenAI

from module_10.agent.config import load_worker_config
from module_10.agent.core.approvals import interrupt_on_for
from module_10.agent.core.output import Usage, WorkerOutput, outcome_from, text_of
from module_10.agent.core.state import AgentState
from module_10.agent.core.token_relay import TokenRelay
from module_10.agent.system_prompt import SYSTEM_PROMPT
from module_10.config import BIFROST_API_KEY, BIFROST_URL

logger = logging.getLogger(__name__)

CONFIG = load_worker_config()

BUILTIN_TOOLS = frozenset(
    {"ls", "read_file", "write_file", "edit_file", "delete", "glob", "grep", "task", "write_todos"}
)

register_harness_profile(
    "openai",
    HarnessProfile(
        excluded_tools=BUILTIN_TOOLS,
        general_purpose_subagent=GeneralPurposeSubagentProfile(enabled=False),
        base_system_prompt="",
    ),
)

# Tool-result trimming: once the request passes this many tokens, older tool outputs are replaced by a
# placeholder; the newest `TOOL_RESULTS_KEPT` stay. Tool results here are small, so it rarely fires.
TOOL_TRIM_TRIGGER_TOKENS = 4000
TOOL_RESULTS_KEPT = 3

DENY_ALL_FILES = [FilesystemPermission(operations=["read", "write"], paths=["/**"], mode="deny")]
CUSTOMER_HEADER = "x-mcp-customer-id"
ROLE_HEADER = "x-mcp-role"
FALLBACK_REPLY = "Sorry, I could not get an answer this time. Please send your message again."
ANSWER_NOW = (
    "Write the reply to the message now, in plain text, using only the tool results below. "
    "You cannot call tools. Do not claim anything was done unless a result says so."
)

SUMMARY_SYSTEM = (
    "You compress a customer-support chat. Write a short factual summary, at most 120 words, of the "
    "conversation so far: the order ids, amounts, decisions and tickets that came up, and anything "
    "still open. No greetings and no advice."
)

model = ChatOpenAI(
    model=CONFIG.model_name,
    base_url=f"{BIFROST_URL}/openai",
    api_key=BIFROST_API_KEY,
    default_headers={"x-bf-vk": BIFROST_API_KEY},
    temperature=CONFIG.temperature,
    max_tokens=CONFIG.max_tokens,
    timeout=CONFIG.request_timeout_seconds,
    max_retries=1,
    streaming=True,  # ask the provider for a token stream (the gateway passes it through)
    stream_usage=True,  # and still report token counts at the end of the stream
)


async def _add_customer(request, handler):
    """Tell the MCP server which customer a tool call is for (the gateway forwards this header)."""
    config = getattr(request.runtime, "config", None) or {}
    configurable = config.get("configurable") or {}
    headers = {
        **(request.headers or {}),
        CUSTOMER_HEADER: configurable.get("customer_id", ""),
        # The tool server refuses admin tools unless this says admin. It comes from the login (see the chat
        # controller), never from the model, and the gateway only forwards headers it is configured to allow.
        ROLE_HEADER: configurable.get("role", "user"),
    }
    return await handler(request.override(headers=headers))


_gateway = MultiServerMCPClient(
    {
        "gateway": {
            "transport": "streamable_http",
            "url": f"{BIFROST_URL}/mcp",
            "headers": {"x-bf-vk": BIFROST_API_KEY},
        }
    },
    tool_interceptors=[_add_customer],
)
_tools: dict[str, Any] = {}
_tools_lock = asyncio.Lock()
_agents: dict[tuple, Any] = {}


async def load_gateway_tools() -> dict[str, Any]:
    """Read the tool list from the gateway (once; call again to refresh)."""
    async with _tools_lock:
        if not _tools:
            _tools.update({t.name: t for t in await _gateway.get_tools()})
    return _tools


async def _tools_for(names: list[str]) -> list[Any]:
    if not names:
        return []
    available = await load_gateway_tools()
    if missing := [n for n in names if n not in available]:
        raise ValueError(f"tool_registry.config names tools the gateway does not offer: {missing}")
    return [available[n] for n in names]


def build_agent(llm, system_prompt: str, tools: list[Any], name: str):
    """A deep agent with exactly these tools, no file access and a fixed output structure."""
    return create_deep_agent(
        model=llm,
        tools=tools,
        system_prompt=system_prompt,
        permissions=DENY_ALL_FILES,
        middleware=[
            ContextEditingMiddleware(
                edits=[ClearToolUsesEdit(trigger=TOOL_TRIM_TRIGGER_TOKENS, keep=TOOL_RESULTS_KEPT)]
            )
        ],
        interrupt_on=interrupt_on_for(tools),
        name=name,
    )


def _get_agent(intent: str, system_prompt: str, tools: list[Any]):
    key = (intent, system_prompt, tuple(t.name for t in tools))
    if key not in _agents:
        _agents[key] = build_agent(model, system_prompt, tools, f"worker-{intent}")
    return _agents[key]


def _system_prompt(state: AgentState) -> str:
    """The skill the router chose; an intent without a skill gets the base prompt plus its note."""
    if state.get("skill_prompt"):
        return state["skill_prompt"]
    note = CONFIG.intent_notes.get(state["intent"], "")
    return f"{SYSTEM_PROMPT}\n\n{note}".strip()


def _text(message) -> str:
    return text_of(message.content)


def _context(state: AgentState) -> list[tuple[str, str]]:
    """Summary of old turns (if any), then the recent messages; the new message is added last."""
    earlier = [m for m in state["messages"][:-1] if _text(m)]
    recent = earlier[-CONFIG.keep_recent_messages :]
    out: list[tuple[str, str]] = []
    if state.get("summary"):
        out.append(("user", f"Summary of the earlier conversation: {state['summary']}"))
        out.append(("assistant", "Understood."))
    out += [("user" if isinstance(m, HumanMessage) else "assistant", _text(m)) for m in recent]
    return out


async def _compress(state: AgentState) -> dict:
    """Summarise everything but the last few messages once the thread gets long."""
    earlier = [m for m in state["messages"][:-1] if _text(m)]
    if len(earlier) <= CONFIG.compress_after_messages:
        return {}
    old = earlier[: -CONFIG.keep_recent_messages]
    transcript = "\n".join(
        f"{'Customer' if isinstance(m, HumanMessage) else 'Agent'}: {_text(m)}" for m in old
    )
    prompt = [
        ("system", SUMMARY_SYSTEM),
        ("user", f"Earlier summary: {state.get('summary') or 'none'}\n\nNew messages:\n{transcript}"),
    ]
    try:
        # TAG_NOSTREAM keeps the summary out of the customer's token stream (see api/chat/chat_stream.py)
        reply = await model.bind(max_tokens=CONFIG.summary_max_tokens).with_config(tags=[TAG_NOSTREAM]).ainvoke(prompt)
    except Exception:
        return {}
    summary = _text(reply).strip()
    if not summary:
        return {}
    return {"summary": summary, "messages": [RemoveMessage(id=m.id) for m in old if m.id]}


def _usage(messages: list) -> dict:
    total = Usage()
    for m in messages:
        meta = getattr(m, "usage_metadata", None)
        if not meta:
            continue
        total.input_tokens += meta.get("input_tokens", 0)
        total.output_tokens += meta.get("output_tokens", 0)
        total.cached_tokens += (meta.get("input_token_details") or {}).get("cache_read", 0)
    return total.model_dump()


def _reply_in(turn: list) -> str:
    """The model's answer for this turn ("" if it gave none).

    Only text after the last tool result counts, and not text sent along with a tool call: that is an
    announcement ("I'll start by pulling..."), not the answer. Earlier turns never count.
    """
    for m in reversed(turn):
        if isinstance(m, ToolMessage):
            break
        if isinstance(m, AIMessage) and not m.tool_calls and (text := _text(m).strip()):
            return text
    return ""


def _output(result: dict, intent: str) -> WorkerOutput:
    """The last thing the agent said is the reply; this turn's tool calls give the rest."""
    turn = result["messages"][_turn_start(result["messages"]) :]
    reply = _reply_in(turn)
    output = outcome_from(turn, reply or FALLBACK_REPLY, intent)
    if not reply:
        output.status = "needs_human"
    return output


def _turn_start(messages: list) -> int:
    """Index of this turn's first message: the agent is given only the recent context, then the new message."""
    return max((i for i, m in enumerate(messages) if isinstance(m, HumanMessage)), default=0)


async def _run_agent(agent, payload: dict, config: dict) -> dict:
    """Run the agent and return its final state, writing its tokens to the graph's custom stream as they come.

    The tokens are for the streaming chat endpoint; when nobody listens (POST /chat) the writer does nothing.
    """
    write, relay, final = get_stream_writer(), TokenRelay(), {}
    async for mode, data in agent.astream(payload, config, stream_mode=["messages", "values"]):
        if mode == "values":
            final = data
            continue
        chunk, metadata = data
        if TAG_NOSTREAM in (metadata.get("tags") or ()):
            continue
        for event in relay.feed(chunk):
            write(event)
    return final


async def _answer_again(system_prompt: str, result: dict) -> None:
    """Some models return nothing after a tool call. Ask once more for the text of the reply only.

    No tools are offered, so nothing (a refund, a ticket) can run a second time.
    """
    messages = result["messages"]
    turn = messages[_turn_start(messages) :]
    if _reply_in(turn) or getattr(turn[-1], "tool_calls", None):
        return  # there is a reply, or the run is waiting on a tool call
    results = "\n".join(f"{m.name}: {_text(m)}" for m in turn if isinstance(m, ToolMessage))
    prompt = [
        ("system", system_prompt),
        *((("user" if isinstance(m, HumanMessage) else "assistant"), _text(m)) for m in messages[: -len(turn)] if _text(m)),
        ("user", f"{_text(turn[0])}\n\n{ANSWER_NOW}\n\nTool results:\n{results or 'none'}"),
    ]
    logger.warning("model returned an empty reply; asking again")
    write, relay, reply = get_stream_writer(), TokenRelay(), None
    write(("status", {"tool": "retry", "label": "The model returned nothing, asking again"}))
    try:
        async for chunk in model.astream(prompt):
            reply = chunk if reply is None else reply + chunk
            for event in relay.feed(chunk):
                write(event)
    except Exception:
        logger.exception("second attempt at a reply failed")
        return
    if reply is not None:
        messages.append(reply)
    if reply is None or not _text(reply).strip():
        logger.warning("model returned an empty reply twice")


async def worker(state: AgentState) -> dict:
    tools = await _tools_for(state.get("tools", []))
    system_prompt = _system_prompt(state)
    agent = _get_agent(state["intent"], system_prompt, tools)
    result = await _run_agent(
        agent,
        {"messages": [*_context(state), ("user", state["user_message"])]},
        {
            "configurable": {"customer_id": state["customer_id"], "role": state.get("role", "user")},
            "recursion_limit": CONFIG.recursion_limit,
        },
    )
    await _answer_again(system_prompt, result)
    output = _output(result, state["intent"])
    update = {
        "reply": output.reply,
        "output": output.model_dump(),
        "usage": _usage(result["messages"]),
        "messages": [AIMessage(output.reply, additional_kwargs={"images": [i.model_dump() for i in output.images]})],
    }
    compressed = await _compress(state)
    if compressed:
        update["summary"] = compressed["summary"]
        update["messages"] = [*compressed["messages"], *update["messages"]]
    return update
