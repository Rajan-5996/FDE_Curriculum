"""Lineage: how a customer, their orders, the products, the vendors and the refunds connect.

customer -> orders -> product -> vendor, and an order -> its refund. The same links read from the vendor's side:
vendor -> products -> orders -> customers. Admin screens only (the routes are admin-guarded).
"""

from collections import defaultdict

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from module_10.api.admin.lineage_schema import (
    AddressRef,
    AdminVendor,
    CustomerCore,
    CustomerLineage,
    CustomerLink,
    LineageOrder,
    ProductLink,
    RefundRef,
    TicketRef,
    Totals,
    VendorLineage,
    VendorLink,
    VendorRef,
)
from module_10.api.customer.customer_schema import VendorOut
from module_10.db.models import Customer, CustomerAddress, Order, Product, ProductReview, Refund, Ticket, Vendor
from module_10.db.session import SessionLocal

PAID_OUT = "Completed"


class _Lookups:
    """The small tables every lineage needs, read once: products, vendors, ratings and refunds by order."""

    def __init__(self, db: Session) -> None:
        self.products = {p.item: p for p in db.scalars(select(Product)).all()}
        self.vendors = {v.vendor_id: v for v in db.scalars(select(Vendor)).all()}
        self.ratings = {
            item: (round(float(avg), 1), n)
            for item, avg, n in db.execute(
                select(ProductReview.item, func.avg(ProductReview.rating), func.count()).group_by(ProductReview.item)
            ).all()
        }
        self.refunds: dict[str, Refund] = {}
        for r in db.scalars(select(Refund).order_by(Refund.requested_on, Refund.refund_id)).all():
            self.refunds[r.order_id] = r  # an order has one refund; the latest wins if there were ever two
        self.names = {c.customer_id: c for c in db.scalars(select(Customer)).all()}

    def vendor_of(self, item: str) -> Vendor | None:
        p = self.products.get(item)
        return self.vendors.get(p.vendor_id) if p and p.vendor_id else None

    def order(self, o: Order) -> LineageOrder:
        p, v = self.products.get(o.item), self.vendor_of(o.item)
        avg, n = self.ratings.get(o.item, (None, 0))
        r = self.refunds.get(o.order_id)
        return LineageOrder(
            order_id=o.order_id,
            customer_id=o.customer_id,
            customer_name=self.names[o.customer_id].name if o.customer_id in self.names else o.customer_id,
            item=o.item,
            category=o.category,
            amount_inr=float(o.amount_inr),
            status=o.status,
            delivered_date=o.delivered_date,
            image_url=p.image_url if p else None,
            vendor=VendorRef(vendor_id=v.vendor_id, name=v.name, city=v.city, state=v.state) if v else None,
            rating_avg=avg,
            review_count=n,
            refund=RefundRef(
                refund_id=r.refund_id, status=r.status, amount_inr=float(r.amount_inr),
                requested_on=r.requested_on, reason=r.reason, decided_by=r.decided_by,
            )
            if r
            else None,
        )


def _totals(orders: list[LineageOrder]) -> Totals:
    refunded = [o.refund for o in orders if o.refund]
    return Totals(
        orders=len(orders),
        spent_inr=sum(o.amount_inr for o in orders if o.status != "Cancelled"),
        refunds=len(refunded),
        refunded_inr=sum(r.amount_inr for r in refunded if r.status == PAID_OUT),
        refund_rate=round(len(refunded) / len(orders), 3) if orders else 0,
    )


def customer_lineage(customer_id: str) -> CustomerLineage | None:
    with SessionLocal() as db:
        c = db.get(Customer, customer_id)
        if c is None:
            return None
        look = _Lookups(db)
        orders = [
            look.order(o)
            for o in db.scalars(select(Order).where(Order.customer_id == customer_id)).all()
        ]
        orders.sort(key=lambda o: int(o.order_id) if o.order_id.isdigit() else 0, reverse=True)
        tickets = db.scalars(select(Ticket).where(Ticket.customer_id == customer_id).order_by(Ticket.created.desc())).all()
        addresses = db.scalars(
            select(CustomerAddress)
            .where(CustomerAddress.customer_id == customer_id)
            .order_by(CustomerAddress.is_default.desc(), CustomerAddress.address_id)
        ).all()

    by_vendor: dict[int, list[LineageOrder]] = defaultdict(list)
    for o in orders:
        if o.vendor:
            by_vendor[o.vendor.vendor_id].append(o)
    links = []
    for vid, rows in by_vendor.items():
        t = _totals(rows)
        links.append(
            VendorLink(**rows[0].vendor.model_dump(), orders=t.orders, spent_inr=t.spent_inr, refunds=t.refunds,
                       refund_inr=sum(o.refund.amount_inr for o in rows if o.refund))
        )
    links.sort(key=lambda v: (-v.orders, v.name))
    return CustomerLineage(
        customer=CustomerCore(
            customer_id=c.customer_id, name=c.name, email=c.email, city=c.city, preferred_language=c.preferred_language
        ),
        totals=_totals(orders),
        addresses=[
            AddressRef(
                address_id=a.address_id, label=a.label, recipient=a.recipient, line1=a.line1, line2=a.line2,
                city=a.city, state=a.state, postal_code=a.postal_code, is_default=a.is_default,
            )
            for a in addresses
        ],
        orders=orders,
        tickets=[TicketRef(id=t.id, type=t.type, summary=t.summary, priority=t.priority, created=t.created) for t in tickets],
        vendors=links,
    )


def _vendor_card(v: Vendor, look: _Lookups, orders: list[LineageOrder]) -> AdminVendor:
    items = [p.item for p in look.products.values() if p.vendor_id == v.vendor_id]
    stars = sum(look.ratings[i][0] * look.ratings[i][1] for i in items if i in look.ratings)
    reviews = sum(look.ratings[i][1] for i in items if i in look.ratings)
    return AdminVendor(
        **VendorOut(
            vendor_id=v.vendor_id, name=v.name, city=v.city, state=v.state, email=v.email, phone=v.phone,
            since_year=v.since_year, specialty=v.specialty,
        ).model_dump(),
        products=len(items),
        customers=len({o.customer_id for o in orders}),
        totals=_totals(orders),
        rating_avg=round(stars / reviews, 1) if reviews else None,
        review_count=reviews,
    )


def _orders_by_vendor(db: Session, look: _Lookups) -> dict[int, list[LineageOrder]]:
    out: dict[int, list[LineageOrder]] = defaultdict(list)
    for o in db.scalars(select(Order)).all():
        if v := look.vendor_of(o.item):
            out[v.vendor_id].append(look.order(o))
    return out


def vendors() -> list[AdminVendor]:
    with SessionLocal() as db:
        look = _Lookups(db)
        by_vendor = _orders_by_vendor(db, look)
        return sorted(
            (_vendor_card(v, look, by_vendor.get(v.vendor_id, [])) for v in look.vendors.values()),
            key=lambda v: v.name,
        )


def vendor_lineage(vendor_id: int) -> VendorLineage | None:
    with SessionLocal() as db:
        look = _Lookups(db)
        v = look.vendors.get(vendor_id)
        if v is None:
            return None
        orders = _orders_by_vendor(db, look).get(vendor_id, [])

    orders.sort(key=lambda o: int(o.order_id) if o.order_id.isdigit() else 0, reverse=True)
    products = []
    for p in sorted((p for p in look.products.values() if p.vendor_id == vendor_id), key=lambda p: p.item):
        mine = [o for o in orders if o.item == p.item]
        avg, n = look.ratings.get(p.item, (None, 0))
        products.append(
            ProductLink(
                item=p.item, category=p.category, image_url=p.image_url, orders=len(mine),
                refunds=sum(1 for o in mine if o.refund), refund_inr=sum(o.refund.amount_inr for o in mine if o.refund),
                rating_avg=avg, review_count=n,
            )
        )
    products.sort(key=lambda p: (-p.orders, p.item))

    by_customer: dict[str, list[LineageOrder]] = defaultdict(list)
    for o in orders:
        by_customer[o.customer_id].append(o)
    customers = []
    for cid, rows in by_customer.items():
        t = _totals(rows)
        customers.append(
            CustomerLink(
                customer_id=cid, name=rows[0].customer_name, city=look.names[cid].city if cid in look.names else "",
                orders=t.orders, spent_inr=t.spent_inr, refunds=t.refunds,
                refund_inr=sum(o.refund.amount_inr for o in rows if o.refund),
            )
        )
    customers.sort(key=lambda c: (-c.spent_inr, c.name))
    return VendorLineage(vendor=_vendor_card(v, look, orders), products=products, customers=customers, orders=orders)
