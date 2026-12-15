"""Write MCP events to the `mcp_call_logs` table (owned by the server project's migrations).

Logging must never break a request: failures are reported to the process log and swallowed.
Secrets and signatures are never stored.
"""

import asyncio
import logging
from typing import Any

from sqlalchemy import insert

from mcp_server import db

logger = logging.getLogger("mcp_server.call_log")

MAX_ERROR_CHARS = 500
MAX_VALUE_CHARS = 1000


def _trim(arguments: dict[str, Any] | None) -> dict[str, Any] | None:
    if arguments is None:
        return None
    return {
        key: value[:MAX_VALUE_CHARS] if isinstance(value, str) else value
        for key, value in arguments.items()
    }


def record(
    *,
    event: str,
    request_id: str | None = None,
    tool_name: str | None = None,
    customer_id: str | None = None,
    arguments: dict[str, Any] | None = None,
    success: bool | None = None,
    error: str | None = None,
    duration_ms: int | None = None,
    client_ip: str | None = None,
) -> None:
    try:
        with db.engine().begin() as con:
            con.execute(
                insert(db.table("mcp_call_logs")).values(
                    event=event,
                    request_id=request_id,
                    tool_name=tool_name,
                    customer_id=customer_id,
                    arguments=_trim(arguments),
                    success=success,
                    error=error[:MAX_ERROR_CHARS] if error else None,
                    duration_ms=duration_ms,
                    client_ip=client_ip,
                )
            )
    except Exception:  # noqa: BLE001
        logger.exception("could not write mcp_call_logs row")


async def arecord(**fields: Any) -> None:
    await asyncio.to_thread(record, **fields)
