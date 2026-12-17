"""Background memory: keeps each customer's long-term profile up to date from their conversations.

    graph.py   the LangGraph: rag -> summariser -> profile
    nodes/     the three steps
    core/      shared pieces: state, profile schema, retriever interface, model
    jobs/      the Celery app and schedule, the tasks, and their database access

Separate from the chat graph (`module_10.agent`); it runs on a schedule, not per request.
"""

from module_10.background.graph import build_memory_graph

__all__ = ["build_memory_graph"]
