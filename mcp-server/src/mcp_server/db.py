"""Database access. Tables are owned by the server project's Alembic migrations."""

from datetime import date, datetime
from decimal import Decimal
from functools import lru_cache

from sqlalchemy import MetaData, Table, create_engine, func, insert, select
from sqlalchemy.engine import Engine
from sqlalchemy.exc import IntegrityError

from mcp_server.config import DATABASE_URL


@lru_cache
def engine() -> Engine:
    return create_engine(DATABASE_URL, pool_pre_ping=True)


@lru_cache
def table(name: str) -> Table:
    return Table(name, MetaData(), autoload_with=engine())


def fetch(query) -> list[dict]:
    with engine().connect() as con:
        return [dict(row) for row in con.execute(query).mappings()]


def today() -> date:
    return date.today()


def clean(value):
    """Make a DB value JSON friendly."""
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    return value


def clean_row(row: dict) -> dict:
    return {key: clean(value) for key, value in row.items()}


def eligibility(order_id: str, customer_id: str) -> dict:
    """Decide whether an order can be refunded. Never changes anything."""
    o, r, p = table("orders"), table("refunds"), table("policy")
    found = fetch(select(o).where(o.c.order_id == order_id, o.c.customer_id == customer_id))
    if not found:
        return {"code": "not_found"}
    order = found[0]
    out = {"order_id": order_id, "item": order["item"], "amount_inr": float(order["amount_inr"])}

    past = fetch(select(r.c.status).where(r.c.order_id == order_id))
    if past:
        return {**out, "code": "already_requested", "refund_status": past[0]["status"]}
    if order["status"] != "Delivered":
        return {**out, "code": "not_delivered"}

    rule = fetch(select(p).where(p.c.category == order["category"]))
    if not rule or not rule[0]["refundable"]:
        return {**out, "code": "non_refundable"}

    age = (today() - order["delivered_date"]).days
    window = int(rule[0]["window_days"])
    out.update(days_since_delivery=age, window_days=window)
    if age > window:
        return {**out, "code": "window_expired"}

    manager_limit = float(rule[0]["manager_approval_above_inr"])
    approver = "Manager" if out["amount_inr"] > manager_limit else "Support lead"
    return {**out, "code": "eligible", "approver": approver}


def request_refund(customer_id: str, order_id: str, reason: str) -> dict:
    """Create the refund row for an order. Runs only after a person approved it in the agent.

    Eligibility is checked again here, so a stale or edited approval can never refund an order
    that the rules do not allow. Returns the check result unchanged when the order is not eligible.
    """
    check = eligibility(order_id, customer_id)
    if check["code"] != "eligible":
        return {"created": False, **check}
    r = table("refunds")
    reason = reason.strip() or "Customer request"
    for _ in range(3):  # two requests at once can pick the same id; the primary key rejects one
        last = fetch(
            select(r.c.refund_id)
            .order_by(func.length(r.c.refund_id).desc(), r.c.refund_id.desc())
            .limit(1)
        )
        refund_id = f"R{(int(last[0]['refund_id'][1:]) if last else 0) + 1:03}"
        try:
            with engine().begin() as con:
                con.execute(
                    insert(r).values(
                        refund_id=refund_id,
                        order_id=order_id,
                        customer_id=customer_id,
                        amount_inr=check["amount_inr"],
                        status="Processing",
                        requested_on=today(),
                        decided_by="Human approval",
                        reason=reason,
                    )
                )
        except IntegrityError:
            continue
        return {
            "created": True,
            "refund_id": refund_id,
            "order_id": order_id,
            "amount_inr": check["amount_inr"],
            "status": "Processing",
        }
    raise RuntimeError("could not allocate a refund id")


def refund_status(customer_id: str, order_id: str = "") -> dict:
    r = table("refunds")
    query = select(r.c.refund_id, r.c.order_id, r.c.amount_inr, r.c.status, r.c.requested_on).where(
        r.c.customer_id == customer_id
    )
    if order_id:
        query = query.where(r.c.order_id == order_id)
    rows = [clean_row(x) for x in fetch(query.order_by(r.c.requested_on.desc()).limit(5))]
    return {"found": bool(rows), "refunds": rows}


def order_status(customer_id: str, order_id: str = "") -> dict:
    o = table("orders")
    query = select(o.c.order_id, o.c.item, o.c.status, o.c.delivered_date).where(
        o.c.customer_id == customer_id
    )
    if order_id:
        query = query.where(o.c.order_id == order_id)
    rows = [clean_row(x) for x in fetch(query.order_by(o.c.order_id.desc()).limit(5))]
    return {"found": bool(rows), "orders": rows}


def policy_rules() -> list[dict]:
    p = table("policy")
    return [
        clean_row(x)
        for x in fetch(select(p.c.category, p.c.window_days, p.c.refundable, p.c.notes))
    ]


def faq_entries() -> list[dict]:
    f = table("faq")
    return fetch(select(f.c.question, f.c.answer))


def create_ticket(customer_id: str, ticket_type: str, summary: str, priority: str) -> dict:
    t = table("tickets")
    summary = summary.strip()
    old = fetch(
        select(t.c.id).where(
            t.c.customer_id == customer_id,
            t.c.type == ticket_type,
            func.lower(t.c.summary) == summary.lower(),
        )
    )
    if old:
        return {"ticket_id": f"TK{old[0]['id']:04}", "existing": True}
    with engine().begin() as con:
        new = con.execute(
            insert(t).values(
                customer_id=customer_id, type=ticket_type, summary=summary, priority=priority
            )
        )
    return {"ticket_id": f"TK{new.inserted_primary_key[0]:04}", "existing": False}
