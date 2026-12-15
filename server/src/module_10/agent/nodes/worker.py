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
from langchain_core.messages import AIMessage, HumanMessage
from langchain_mcp_adapters.client import MultiServerMCPClient
from langchain_openai import ChatOpenAI

from module_10.agent.config import load_worker_config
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

DENY_ALL_FILES = [FilesystemPermission(operations=["read", "write"], paths=["/**"], mode="deny")]
CUSTOMER_HEADER = "x-mcp-customer-id"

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
    """A deep agent with exactly these tools and no file access."""
    return create_deep_agent(
        model=llm,
        tools=tools,
        system_prompt=system_prompt,
        permissions=DENY_ALL_FILES,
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


def _history(state: AgentState) -> list[tuple[str, str]]:
    earlier = state["messages"][:-1][-CONFIG.history_messages :]
    return [
        ("user" if isinstance(m, HumanMessage) else "assistant", m.content)
        for m in earlier
        if isinstance(m.content, str) and m.content
    ]


async def worker(state: AgentState) -> dict:
    tools = await _tools_for(state.get("tools", []))
    agent = _get_agent(state["intent"], _system_prompt(state), tools)
    result = await agent.ainvoke(
        {"messages": [*_history(state), ("user", state["user_message"])]},
        {
            "configurable": {"customer_id": state["customer_id"]},
            "recursion_limit": CONFIG.recursion_limit,
        },
    )
    reply = next(
        (
            m.content
            for m in reversed(result["messages"])
            if isinstance(m, AIMessage) and m.content and not m.tool_calls
        ),
        "Sorry, I could not complete that. A human agent will follow up.",
    )
    return {"reply": reply, "messages": [AIMessage(reply)]}
