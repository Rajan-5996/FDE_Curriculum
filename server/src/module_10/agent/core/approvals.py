"""Human approval for sensitive tools.

Which tools need a person is decided in `[approval]` of config/tool_registry.config, not in code: add
a tool name there and the agent pauses before every call to it. The pause is a LangGraph interrupt,
saved by the Postgres checkpointer under the conversation's `thread_id`; the run continues when
`resume_command()` is sent to the same thread (see api/approvals).
"""

from typing import Any, Literal

from langgraph.types import Command

from module_10.agent.config import load_tool_registry_config

Decision = Literal["approve", "reject"]

APPROVER_BY_TOOL: dict[str, str] = load_tool_registry_config().approval_tools
APPROVAL_TOOLS = frozenset(APPROVER_BY_TOOL)


def interrupt_on_for(tools: list[Any]) -> dict[str, dict]:
    """The `interrupt_on` setting for the tools of one agent: only the sensitive ones are listed."""
    return {
        t.name: {"allowed_decisions": ["approve", "edit", "reject"]}
        for t in tools
        if t.name in APPROVAL_TOOLS
    }


def pending_requests(interrupts: Any) -> list[dict]:
    """The tool calls waiting for a decision, as plain dicts: name, args, description and who approves it."""
    out: list[dict] = []
    for item in interrupts or ():
        value = getattr(item, "value", item)
        for action in (value or {}).get("action_requests", []):
            out.append(
                {
                    "tool": action.get("name", ""),
                    "args": action.get("args", {}),
                    "description": action.get("description", ""),
                    "approver": APPROVER_BY_TOOL.get(action.get("name", ""), "admin"),
                }
            )
    return out


def resume_command(decision: Decision, count: int, message: str = "") -> Command:
    """The command that continues a paused run: the same decision for each of the `count` calls."""
    entry: dict[str, Any] = {"type": decision}
    if decision == "reject":
        entry["message"] = message or "The request was not approved."
    return Command(resume={"decisions": [dict(entry) for _ in range(max(count, 1))]})
