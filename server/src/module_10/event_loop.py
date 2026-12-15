"""Event loop for the API.

psycopg (used by the LangGraph Postgres checkpointer and store) cannot run on the Windows default
ProactorEventLoop. Start the API with this loop instead:

    uv run uvicorn module_10.api.app:app --loop module_10.event_loop:selector_loop --no-server-header
"""

import asyncio
import selectors


def selector_loop() -> asyncio.AbstractEventLoop:
    return asyncio.SelectorEventLoop(selectors.SelectSelector())
