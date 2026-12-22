from datetime import date, datetime

from pydantic import BaseModel

from module_10.api.customer.customer_schema import VendorOut


class VendorRef(BaseModel):
    vendor_id: int
    name: str
    city: str
    state: str


class RefundRef(BaseModel):
    refund_id: str
    status: str
    amount_inr: float
    requested_on: date
    reason: str
    decided_by: str | None = None


class LineageOrder(BaseModel):
    """One order with everything it connects to: who bought it, the product, its vendor and any refund."""

    order_id: str
    customer_id: str
    customer_name: str
    item: str
    category: str
    amount_inr: float
    status: str
    delivered_date: date | None = None
    image_url: str | None = None
    vendor: VendorRef | None = None
    rating_avg: float | None = None
    review_count: int = 0
    refund: RefundRef | None = None


class TicketRef(BaseModel):
    id: int
    type: str
    summary: str
    priority: str
    created: datetime


class AddressRef(BaseModel):
    address_id: int
    label: str
    recipient: str
    line1: str
    line2: str | None = None
    city: str
    state: str
    postal_code: str
    is_default: bool


class Totals(BaseModel):
    orders: int = 0
    spent_inr: float = 0  # delivered and shipped orders, cancelled ones excluded
    refunds: int = 0
    refunded_inr: float = 0  # refunds that were paid out
    refund_rate: float = 0  # share of the orders that have a refund, 0 to 1


class VendorLink(VendorRef):
    """A vendor as seen from one customer: what they bought from it."""

    orders: int
    spent_inr: float
    refunds: int
    refund_inr: float


class CustomerLink(BaseModel):
    """A customer as seen from one vendor: what they bought from it."""

    customer_id: str
    name: str
    city: str
    orders: int
    spent_inr: float
    refunds: int
    refund_inr: float


class ProductLink(BaseModel):
    item: str
    category: str
    image_url: str | None = None
    orders: int
    refunds: int
    refund_inr: float
    rating_avg: float | None = None
    review_count: int = 0


class CustomerCore(BaseModel):
    customer_id: str
    name: str
    email: str
    city: str
    preferred_language: str


class CustomerLineage(BaseModel):
    customer: CustomerCore
    totals: Totals
    addresses: list[AddressRef]
    orders: list[LineageOrder]
    tickets: list[TicketRef]
    vendors: list[VendorLink]


class AdminVendor(VendorOut):
    products: int
    customers: int
    totals: Totals
    rating_avg: float | None = None
    review_count: int = 0


class VendorLineage(BaseModel):
    vendor: AdminVendor
    products: list[ProductLink]
    customers: list[CustomerLink]
    orders: list[LineageOrder]
