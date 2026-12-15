"""LangGraph checkpointer and store, both on Postgres, in their own `graph` schema.

    async with open_persistence() as (checkpointer, store):
        graph = build_graph(checkpointer, store)

- checkpointer: saves the graph state after every step per `thread_id`, so a conversation can
  continue later (and survive restarts).
- store: long-term key-value memory shared across threads (for example per-customer notes).

Both share one async connection pool whose connections use `search_path=graph`, so LangGraph
creates (`setup()`) and uses its tables (`checkpoints`, `checkpoint_blobs`, `checkpoint_writes`,
`store`, ...) in the `graph` schema and never in `public`, which holds the application tables.
The schema itself is created by an Alembic migration; LangGraph creates and upgrades its own tables.
"""

from contextlib import asynccontextmanager

from langgraph.checkpoint.postgres.aio import AsyncPostgresSaver
from langgraph.store.postgres.aio import AsyncPostgresStore
from psycopg.rows import dict_row
from psycopg_pool import AsyncConnectionPool

from module_10.config import DATABASE_URL

SCHEMA = "graph"


def _conninfo() -> str:
    """psycopg wants a plain postgresql:// URL, not the SQLAlchemy +psycopg form."""
    return DATABASE_URL.replace("postgresql+psycopg://", "postgresql://", 1)


@asynccontextmanager
async def open_persistence(max_connections: int = 10):
    async with AsyncConnectionPool(
        _conninfo(),
        max_size=max_connections,
        open=False,
        kwargs={
            "autocommit": True,
            "prepare_threshold": 0,
            "row_factory": dict_row,
            "options": f"-c search_path={SCHEMA}",
        },
    ) as pool:
        checkpointer = AsyncPostgresSaver(pool)
        store = AsyncPostgresStore(pool)
        await checkpointer.setup()
        await store.setup()
        yield checkpointer, store
