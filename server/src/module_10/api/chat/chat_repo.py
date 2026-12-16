from typing import Any


def _config(customer_id: str, thread_key: str) -> dict:
    return {"configurable": {"thread_id": thread_key, "customer_id": customer_id}}


async def run_graph(graph: Any, message: str, customer_id: str, thread_key: str) -> dict:
    return await graph.ainvoke({"messages": [("user", message)]}, _config(customer_id, thread_key))


async def resume_graph(graph: Any, command: Any, customer_id: str, thread_key: str) -> dict:
    """Continue a run that was paused for approval (`command` comes from agent.core.approvals)."""
    return await graph.ainvoke(command, _config(customer_id, thread_key))


async def thread_state(graph: Any, thread_key: str) -> Any:
    """The saved state of a thread, including any interrupt it is paused on."""
    return await graph.aget_state({"configurable": {"thread_id": thread_key}})
