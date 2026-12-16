"""Background memory graph: reads a customer's new conversation and keeps their long-term profile up to date.

It is separate from the chat graph (`module_10.agent`) and is meant to run on a schedule, not per request.
"""

from module_10.background.graph import build_memory_graph

__all__ = ["build_memory_graph"]
