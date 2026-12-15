from typing import Any


async def run_graph(graph: Any, message: str, customer_id: str, thread_key: str) -> dict:
    return await graph.ainvoke(
        {"messages": [("user", message)]},
        {"configurable": {"thread_id": thread_key, "customer_id": customer_id}},
    )
