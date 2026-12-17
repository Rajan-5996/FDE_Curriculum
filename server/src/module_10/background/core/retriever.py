"""Where the rag node looks things up. The real one will search pgvector; until it is set up there is none."""

from typing import Protocol


class Retriever(Protocol):
    async def __call__(self, customer_id: str, query: str, limit: int = 5) -> list[str]:
        """Earlier facts and episodes of this customer that are related to `query`."""


async def no_retriever(customer_id: str, query: str, limit: int = 5) -> list[str]:
    return []
