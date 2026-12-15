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

Output: the agent must finish with a fixed structure (`WorkerOutput`: reply, status, order_id,
ticket_id, amount_inr), returned through a structured-output tool that works with any provider.

Prompt caching: providers cache the longest identical prefix of a request, so the prompt is ordered
from most to least stable: system prompt (the skill), tools, then the conversation summary, recent
messages and the new message. Nothing customer-specific goes in the system prompt. Cached tokens are
reported in `usage` so you can see whether the provider is caching.

Context compression: once a thread holds more than `compress_after_messages` earlier messages, the
older ones are summarised by the model into `state["summary"]` and removed from the stored messages;
only the last `keep_recent_messages` stay word for word.
"""

import asyncio
from typing import Any

from deepagents import (
    FilesystemPermission,
    GeneralPurposeSubagentProfile,
    HarnessProfile,
    create_deep_agent,
    register_harness_profile,
)
from langchain.agents.middleware import ClearToolUsesEdit, ContextEditingMiddleware
from langchain.agents.structured_output import ToolStrategy
from langchain_core.messages import AIMessage, HumanMessage, RemoveMessage
from langchain_mcp_adapters.client import MultiServerMCPClient
from langchain_openai import ChatOpenAI

from module_10.agent.config import load_worker_config
from module_10.agent.core.approvals import interrupt_on_for
from module_10.agent.core.output import Usage, WorkerOutput
from module_10.agent.core.state import AgentState
from module_10.agent.system_prompt import SYSTEM_PROMPT
from module_10.config import BIFROST_API_KEY, BIFROST_URL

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
FALLBACK_REPLY = "Sorry, I could not complete that. A human agent will follow up."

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
)


async def _add_customer(request, handler):
    """Tell the MCP server which customer a tool call is for (the gateway forwards this header)."""
    config = getattr(request.runtime, "config", None) or {}
    customer_id = (config.get("configurable") or {}).get("customer_id", "")
    return await handler(request.override(headers={**(request.headers or {}), CUSTOMER_HEADER: customer_id}))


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
        response_format=ToolStrategy(WorkerOutput),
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
    return message.content if isinstance(message.content, str) else ""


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
        reply = await model.bind(max_tokens=CONFIG.summary_max_tokens).ainvoke(prompt)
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


def _output(result: dict) -> WorkerOutput:
    structured = result.get("structured_response")
    if isinstance(structured, WorkerOutput):
        return structured
    text = next(
        (_text(m) for m in reversed(result["messages"]) if isinstance(m, AIMessage) and _text(m)),
        FALLBACK_REPLY,
    )
    return WorkerOutput(reply=text, status="needs_human")


async def worker(state: AgentState) -> dict:
    tools = await _tools_for(state.get("tools", []))
    agent = _get_agent(state["intent"], _system_prompt(state), tools)
    result = await agent.ainvoke(
        {"messages": [*_context(state), ("user", state["user_message"])]},
        {
            "configurable": {"customer_id": state["customer_id"]},
            "recursion_limit": CONFIG.recursion_limit,
        },
    )
    output = _output(result)
    update = {
        "reply": output.reply,
        "output": output.model_dump(),
        "usage": _usage(result["messages"]),
        "messages": [AIMessage(output.reply)],
    }
    compressed = await _compress(state)
    if compressed:
        update["summary"] = compressed["summary"]
        update["messages"] = [*compressed["messages"], *update["messages"]]
    return update
