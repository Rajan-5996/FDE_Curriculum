"""rag node: the first step. Finds what is already known that relates to the new conversation."""

from module_10.background.core.retriever import Retriever
from module_10.background.core.state import MemoryState

QUERY_CHARS = 2000  # the search text is the start of the conversation, not all of it


def make_rag_node(retriever: Retriever, limit: int = 5):
    async def rag(state: MemoryState) -> dict:
        query = state["conversation"][:QUERY_CHARS]
        return {"passages": await retriever(state["customer_id"], query, limit) if query.strip() else []}

    return rag
