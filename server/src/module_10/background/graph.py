"""Background memory graph: START -> rag -> summariser -> profile -> END.

    graph = build_memory_graph(llm, retriever)
    result = await graph.ainvoke({"customer_id": "C001", "conversation": "...", "profile": {...}})
    result["new_profile"]

It has no checkpointer: a run is short and is simply repeated if it fails. The model and the retriever are
passed in, so the same graph runs with the real gateway model or a test one.
"""

from langgraph.graph import END, START, StateGraph

from module_10.background.nodes import make_profile_node, make_rag_node, make_summariser_node
from module_10.background.core.retriever import Retriever, no_retriever
from module_10.background.core.state import MemoryState


def build_memory_graph(llm, retriever: Retriever = no_retriever):
    builder = StateGraph(MemoryState)
    builder.add_node("rag", make_rag_node(retriever))
    builder.add_node("summariser", make_summariser_node(llm))
    builder.add_node("profile", make_profile_node(llm))
    builder.add_edge(START, "rag")
    builder.add_edge("rag", "summariser")
    builder.add_edge("summariser", "profile")
    builder.add_edge("profile", END)
    return builder.compile()
