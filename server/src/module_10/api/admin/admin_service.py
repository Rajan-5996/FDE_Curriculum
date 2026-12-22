from sqlalchemy import select

from module_10.api.admin.admin_schema import (
    AdminActivity,
    AdminCustomer,
    AdminOverview,
    AdminRefund,
    AdminStats,
    AdminTicket,
)
from module_10.api.customer.product_info import products_for
from module_10.db.models import Customer, McpCallLog, Order, Product, Refund, Ticket
from module_10.db.session import SessionLocal


def overview() -> AdminOverview:
    """Every customer's requests in one read: for the admin screens only (the route is admin-guarded)."""
    with SessionLocal() as db:
        customers = db.scalars(select(Customer).order_by(Customer.customer_id)).all()
        orders = db.scalars(select(Order)).all()
        refunds = db.scalars(select(Refund).order_by(Refund.requested_on.desc(), Refund.refund_id.desc())).all()
        images = {p.item: p.image_url for p in db.scalars(select(Product)).all()}
        tickets = db.scalars(select(Ticket).order_by(Ticket.created.desc())).all()
        activity = db.scalars(
            select(McpCallLog).where(McpCallLog.event == "tool_call").order_by(McpCallLog.id.desc()).limit(30)
        ).all()

    names = {c.customer_id: c.name for c in customers}
    by_order = {o.order_id: o for o in orders}

    def count(rows, cid):
        return sum(1 for r in rows if r.customer_id == cid)

    return AdminOverview(
        stats=AdminStats(
            customers=len(customers),
            orders=len(orders),
            refunds=len(refunds),
            pending_refunds=sum(r.status == "Pending approval" for r in refunds),
            processing_refunds=sum(r.status == "Processing" for r in refunds),
            refunded_inr=float(sum(r.amount_inr for r in refunds if r.status == "Completed")),
            tickets=len(tickets),
            high_priority_tickets=sum(t.priority == "high" for t in tickets),
        ),
        refunds=[
            AdminRefund(
                refund_id=r.refund_id,
                customer_id=r.customer_id,
                customer_name=names.get(r.customer_id, r.customer_id),
                order_id=r.order_id,
                item=by_order[r.order_id].item if r.order_id in by_order else None,
                category=by_order[r.order_id].category if r.order_id in by_order else None,
                amount_inr=float(r.amount_inr),
                status=r.status,
                requested_on=r.requested_on,
                decided_by=r.decided_by,
                reason=r.reason,
                image_url=images.get(by_order[r.order_id].item) if r.order_id in by_order else None,
            )
            for r in refunds
        ],
        tickets=[
            AdminTicket(
                id=t.id,
                customer_id=t.customer_id,
                customer_name=names.get(t.customer_id, t.customer_id),
                type=t.type,
                summary=t.summary,
                priority=t.priority,
                created=t.created,
            )
            for t in tickets
        ],
        customers=[
            AdminCustomer(
                customer_id=c.customer_id,
                name=c.name,
                email=c.email,
                city=c.city,
                preferred_language=c.preferred_language,
                orders=count(orders, c.customer_id),
                refunds=count(refunds, c.customer_id),
                tickets=count(tickets, c.customer_id),
                spent_inr=float(
                    sum(o.amount_inr for o in orders if o.customer_id == c.customer_id and o.status != "Cancelled")
                ),
            )
            for c in customers
        ],
        activity=[
            AdminActivity(
                id=a.id, customer_id=a.customer_id, tool=a.tool_name or "", success=a.success, created_at=a.created_at
            )
            for a in activity
        ],
        products=products_for(db, {by_order[r.order_id].item for r in refunds if r.order_id in by_order}),
    )
