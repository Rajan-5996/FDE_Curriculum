from datetime import date, timedelta

from sqlalchemy import select

from module_10.api.customer.customer_schema import (
    ActivityOut,
    OrderOut,
    Overview,
    PolicyOut,
    Profile,
    RefundOut,
    TicketOut,
)
from module_10.api.customer.product_info import products_for
from module_10.db.models import Customer, McpCallLog, Order, Policy, Product, Refund, Ticket
from module_10.db.session import SessionLocal


def overview(customer_id: str) -> Overview | None:
    """Everything the database holds about one customer. The id comes from the login, never the request."""
    with SessionLocal() as db:
        customer = db.get(Customer, customer_id)
        if customer is None:
            return None
        orders = db.scalars(select(Order).where(Order.customer_id == customer_id).order_by(Order.order_id)).all()
        refunds = db.scalars(
            select(Refund).where(Refund.customer_id == customer_id).order_by(Refund.requested_on.desc())
        ).all()
        tickets = db.scalars(
            select(Ticket).where(Ticket.customer_id == customer_id).order_by(Ticket.created.desc())
        ).all()
        items = {o.order_id: o.item for o in orders}
        categories = {o.category for o in orders}
        policies = {
            p.category: p
            for p in db.scalars(select(Policy).where(Policy.category.in_(categories or {""}))).all()
        }
        images = {
            p.item: p.image_url
            for p in db.scalars(select(Product).where(Product.item.in_(set(items.values()) or {""}))).all()
        }
        latest_refund: dict[str, str] = {}
        for r in refunds:  # newest first, so the first one seen per order is the latest
            latest_refund.setdefault(r.order_id, r.refund_id)
        activity = db.scalars(
            select(McpCallLog)
            .where(McpCallLog.customer_id == customer_id, McpCallLog.event == "tool_call")
            .order_by(McpCallLog.id.desc())
            .limit(25)
        ).all()
        today = date.today()

        def order_out(o: Order) -> OrderOut:
            pol = policies.get(o.category)
            window = pol.window_days if pol else 0
            refundable = bool(pol and pol.refundable)
            return_by = (
                o.delivered_date + timedelta(days=window)
                if o.delivered_date and refundable and o.status == "Delivered"
                else None
            )
            return OrderOut(
                order_id=o.order_id,
                item=o.item,
                category=o.category,
                amount_inr=float(o.amount_inr),
                status=o.status,
                delivered_date=o.delivered_date,
                window_days=window,
                refundable=refundable,
                policy_note=pol.notes if pol else None,
                return_by=return_by,
                return_open=bool(return_by and today <= return_by),
                refund_id=latest_refund.get(o.order_id),
                image_url=images.get(o.item),
            )

        return Overview(
            profile=Profile(
                customer_id=customer.customer_id,
                name=customer.name,
                email=customer.email,
                city=customer.city,
                preferred_language=customer.preferred_language,
            ),
            orders=[order_out(o) for o in orders],
            refunds=[
                RefundOut(
                    refund_id=r.refund_id,
                    order_id=r.order_id,
                    item=items.get(r.order_id),
                    amount_inr=float(r.amount_inr),
                    status=r.status,
                    requested_on=r.requested_on,
                    decided_by=r.decided_by,
                    reason=r.reason,
                    image_url=images.get(items.get(r.order_id, "")),
                )
                for r in refunds
            ],
            tickets=[
                TicketOut(id=t.id, type=t.type, summary=t.summary, priority=t.priority, created=t.created)
                for t in tickets
            ],
            policies=[
                PolicyOut(
                    category=p.category,
                    window_days=p.window_days,
                    refundable=p.refundable,
                    notes=p.notes,
                    manager_approval_above_inr=float(p.manager_approval_above_inr),
                )
                for p in sorted(policies.values(), key=lambda p: p.category)
            ],
            activity=[
                ActivityOut(id=a.id, tool=a.tool_name or "", success=a.success, created_at=a.created_at)
                for a in activity
            ],
            products=products_for(db, set(items.values())),
        )
