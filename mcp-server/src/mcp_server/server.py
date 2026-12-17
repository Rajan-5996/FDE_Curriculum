"""MCP server exposing the refund-agent tools over streamable HTTP.

Run: uv run mcp-server        (serves http://127.0.0.1:8100/mcp)

Security:
- Every request must carry `Authorization: Bearer <MCP_AUTH_TOKEN>` (see auth.py).
- Customer-scoped tools read the customer from the `X-MCP-Customer-Id` header, which the gateway
  forwards from its caller. The model never supplies it.
- Every tool call, and every rejected request, is written to the `mcp_call_logs` table.
"""

import functools
import inspect
import re
import time
from typing import Literal

import uvicorn
from mcp.server.mcpserver import Context, MCPServer

from mcp_server import cache, call_log, db
from mcp_server.auth import BearerAuthMiddleware
from mcp_server.config import CACHE_POLICY_TTL_SECONDS, CACHE_TTL_SECONDS, MCP_AUTH_TOKEN, MCP_HOST, MCP_PORT

mcp = MCPServer("refund-agent")


def customer_id(ctx: Context) -> str:
    value = (ctx.headers or {}).get("x-mcp-customer-id", "").strip()
    if not value:
        raise ValueError("Missing customer id")
    return value


def logged(func):
    """Record every call of the tool (arguments, customer, outcome, duration) in mcp_call_logs."""
    signature = inspect.signature(func)

    @functools.wraps(func)
    def wrapper(*args, **kwargs):
        bound = signature.bind_partial(*args, **kwargs).arguments
        ctx = next((v for v in bound.values() if isinstance(v, Context)), None)
        arguments = {k: v for k, v in bound.items() if not isinstance(v, Context)}
        headers = (ctx.headers if ctx else None) or {}
        started = time.perf_counter()
        success, error = True, None
        try:
            return func(*args, **kwargs)
        except Exception as exc:
            success, error = False, f"{type(exc).__name__}: {exc}"
            raise
        finally:
            call_log.record(
                event="tool_call",
                request_id=headers.get("x-mcp-nonce"),
                tool_name=func.__name__,
                customer_id=headers.get("x-mcp-customer-id") or None,
                arguments=arguments,
                success=success,
                error=error,
                duration_ms=round((time.perf_counter() - started) * 1000),
            )

    return wrapper


@mcp.tool()
@logged
def check_eligibility(order_id: str, ctx: Context) -> dict:
    """Check whether an order can be refunded. Does not refund anything."""
    cid = customer_id(ctx)
    return cache.remember(
        cache.key("eligibility", cid, order_id), CACHE_TTL_SECONDS, lambda: db.eligibility(order_id, cid)
    )


@mcp.tool()
@logged
def refund_status(ctx: Context, order_id: str = "") -> dict:
    """Get the customer's latest refunds, optionally for one order."""
    cid = customer_id(ctx)
    return cache.remember(
        cache.key("refund_status", cid, order_id), CACHE_TTL_SECONDS, lambda: db.refund_status(cid, order_id)
    )


@mcp.tool()
@logged
def order_status(ctx: Context, order_id: str = "") -> dict:
    """Get one order, or the customer's latest 5 orders if order_id is empty."""
    cid = customer_id(ctx)
    return cache.remember(
        cache.key("order_status", cid, order_id), CACHE_TTL_SECONDS, lambda: db.order_status(cid, order_id)
    )


@mcp.tool()
@logged
def request_refund(order_id: str, reason: str, ctx: Context) -> dict:
    """Create the refund for an eligible order. WRITES to the database.

    The agent pauses for a human to approve this call before it runs; call it only after
    check_eligibility said the order is eligible. Eligibility is checked again here, always against the
    database and never the cache.
    """
    cid = customer_id(ctx)
    try:
        return db.request_refund(cid, order_id, reason)
    finally:
        # A refund now exists (or the order changed), so what the read tools cached for it is out of date.
        cache.forget(
            cache.key("eligibility", cid, order_id),
            cache.key("refund_status", cid, order_id),
            cache.key("refund_status", cid, ""),
        )


STOP = set("a an the is are can i my of to for do does what how in on it be if you".split())


def _words(text: str) -> set[str]:
    return {w.rstrip("s") for w in re.findall(r"[a-z]+", text.lower()) if w not in STOP}


@mcp.tool()
@logged
def search_policy(query: str, ctx: Context) -> dict:
    """Search the refund policy rules and the FAQ."""
    words = _words(query)
    # The policy and FAQ are the same for every customer and rarely change, so they are cached once, not per query.
    rules = cache.remember(cache.key("policy_rules", ""), CACHE_POLICY_TTL_SECONDS, db.policy_rules)
    faq_entries = cache.remember(cache.key("faq_entries", ""), CACHE_POLICY_TTL_SECONDS, db.faq_entries)
    named = [r for r in rules if _words(r["category"]) & words]
    ranked = sorted(faq_entries, key=lambda f: -len(words & _words(f["question"])))
    faq = [f for f in ranked[:3] if words & _words(f["question"])]
    return {"rules": named or rules, "faq": faq}


@mcp.tool()
@logged
def create_ticket(
    ticket_type: Literal["complaint", "human_agent"],
    summary: str,
    ctx: Context,
    priority: Literal["normal", "high"] = "normal",
) -> dict:
    """Raise a support ticket for a complaint or a human handover."""
    return db.create_ticket(customer_id(ctx), ticket_type, summary, priority)


def build_app():
    app = mcp.streamable_http_app(host=MCP_HOST)
    app.add_middleware(BearerAuthMiddleware, token=MCP_AUTH_TOKEN)
    return app


def main() -> None:
    uvicorn.run(build_app(), host=MCP_HOST, port=MCP_PORT, server_header=False)


if __name__ == "__main__":
    main()
