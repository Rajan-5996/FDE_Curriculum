"""LangGraph app: START -> orchestrator -> intent_router -> worker -> END."""

from langgraph.graph import END, START, StateGraph

from module_10.agent.nodes import intent_router, orchestrator, worker
from module_10.agent.core.state import AgentState


def build_graph(checkpointer=None, store=None):
    """Compile the graph. Pass the Postgres checkpointer and store from `open_persistence()`.

    With a checkpointer, every run needs `config={"configurable": {"thread_id": ...}}`.
    """
    builder = StateGraph(AgentState)
    builder.add_node("orchestrator", orchestrator)
    builder.add_node("intent_router", intent_router)
    builder.add_node("worker", worker)
    builder.add_edge(START, "orchestrator")
    builder.add_edge("orchestrator", "intent_router")
    builder.add_edge("intent_router", "worker")
    builder.add_edge("worker", END)
    return builder.compile(checkpointer=checkpointer, store=store)


graph = build_graph()
