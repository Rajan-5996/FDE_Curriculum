"""The refund row that goes with a refund request waiting for an admin.

A request made in chat pauses the agent until an admin decides. So that the rest of the app can see it
meanwhile (the customer's Refunds page, the admin tables, the lineage pages), the API writes the refund row at
the moment of the pause, with status "Pending approval" and `decided_by = AWAITING`. Then:
- approve: the MCP tool `request_refund` finds that row and turns it into "Processing" (it creates a new row only
  when there is none); `settle` then records which admin approved it;
- reject: `settle` sets it to "Rejected" and records which admin rejected it.
A second request for the same order finds the row and is answered "already requested", so duplicates are blocked.
The same marker string is used in mcp-server/src/mcp_server/db.py.
"""

from datetime import date
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from module_10.db.models import Order, Refund
from module_10.db.session import SessionLocal

AWAITING = "Awaiting admin"
REFUND_TOOL = "request_refund"


def _refund_orders(actions: list[dict]) -> list[tuple[str, str]]:
    """(order_id, reason) of every refund among the paused tool calls."""
    return [
        (str(a["args"].get("order_id", "")), str(a["args"].get("reason", "")).strip() or "Customer request")
        for a in actions
        if a.get("tool", "").endswith(REFUND_TOOL)
    ]


def _next_id(db: Session) -> str:
    last = db.scalar(select(Refund.refund_id).order_by(func.length(Refund.refund_id).desc(), Refund.refund_id.desc()).limit(1))
    return f"R{(int(last[1:]) if last else 0) + 1:03}"


def record_pending(customer_id: str, actions: list[dict]) -> list[str]:
    """Write the "Pending approval" row for each paused refund. Safe to repeat: an order that already has a refund is skipped."""
    created: list[str] = []
    for order_id, reason in _refund_orders(actions):
        for _ in range(3):  # two requests at once can pick the same id; the primary key rejects one
            with SessionLocal() as db:
                order = db.get(Order, order_id)
                if order is None or order.customer_id != customer_id or order.status != "Delivered":
                    break
                if db.scalar(select(Refund.refund_id).where(Refund.order_id == order_id)):
                    break
                refund_id = _next_id(db)
                db.add(
                    Refund(
                        refund_id=refund_id, order_id=order_id, customer_id=customer_id, amount_inr=order.amount_inr,
                        status="Pending approval", requested_on=date.today(), decided_by=AWAITING, reason=reason[:500],
                    )
                )
                try:
                    db.commit()
                except IntegrityError:
                    continue
                created.append(refund_id)
                break
    return created


def settle(customer_id: str, actions: list[dict], decision: str, admin: str) -> None:
    """After an admin's decision: record who decided, and close a row the tool did not move on.

    Approved: the tool made the row "Processing"; it is stamped with the admin. If the tool refused (the order was
    no longer eligible) the row is still waiting, so it is closed as "Rejected" instead of waiting for ever.
    """
    with SessionLocal() as db:
        for order_id, _ in _refund_orders(actions):
            row = db.scalar(
                select(Refund).where(Refund.order_id == order_id, Refund.customer_id == customer_id)
                .order_by(Refund.requested_on.desc(), Refund.refund_id.desc())
            )
            if row is None:
                continue
            still_waiting = row.status == "Pending approval" and row.decided_by == AWAITING
            if decision == "reject" and still_waiting:
                row.status, row.decided_by = "Rejected", f"Rejected by {admin}"
            elif decision == "approve" and row.status == "Processing" and row.decided_by in (AWAITING, "Human approval"):
                row.decided_by = f"Approved by {admin}"
            elif decision == "approve" and still_waiting:
                row.status, row.decided_by = "Rejected", "Not eligible at approval"
        db.commit()


def as_dicts(pending: list[Any]) -> list[dict]:
    return [p if isinstance(p, dict) else p.model_dump() for p in pending]
