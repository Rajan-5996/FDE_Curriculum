"""Minimal LangGraph app: START -> chat -> END.

Run: uv run python -m module_10.agent.graph "your question"
"""

import sys

from langgraph.graph import END, START, MessagesState, StateGraph

from module_10.agent.nodes import chat


def build_graph():
    """Assemble and compile the graph."""
    builder = StateGraph(MessagesState)
    builder.add_node("chat", chat)
    builder.add_edge(START, "chat")
    builder.add_edge("chat", END)
    return builder.compile()


graph = build_graph()


def main() -> None:
    question = " ".join(sys.argv[1:]) or "Say hello in one sentence."
    result = graph.invoke({"messages": [("user", question)]})
    print(result["messages"][-1].content)


if __name__ == "__main__":
    main()
