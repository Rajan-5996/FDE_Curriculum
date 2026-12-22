from datetime import date, datetime

from pydantic import BaseModel


class Profile(BaseModel):
    customer_id: str
    name: str
    email: str
    city: str
    preferred_language: str


class OrderOut(BaseModel):
    order_id: str
    item: str
    category: str
    amount_inr: float
    status: str
    delivered_date: date | None = None
    window_days: int
    refundable: bool
    policy_note: str | None = None
    return_by: date | None = None  # delivered date + window, when the item is delivered and refundable
    return_open: bool = False  # still inside the return window today
    refund_id: str | None = None  # the latest refund on this order, if any
    image_url: str | None = None  # the product picture, when the catalogue has one


class RefundOut(BaseModel):
    refund_id: str
    order_id: str
    item: str | None = None
    amount_inr: float
    status: str
    requested_on: date
    decided_by: str | None = None
    reason: str
    image_url: str | None = None


class TicketOut(BaseModel):
    id: int
    type: str
    summary: str
    priority: str
    created: datetime


class ActivityOut(BaseModel):
    id: int
    tool: str
    success: bool | None = None
    created_at: datetime


class PolicyOut(BaseModel):
    category: str
    window_days: int
    refundable: bool
    notes: str | None = None
    manager_approval_above_inr: float


class VendorOut(BaseModel):
    vendor_id: int
    name: str
    city: str
    state: str
    email: str
    phone: str
    since_year: int
    specialty: str


class ReviewOut(BaseModel):
    review_id: int
    reviewer: str
    rating: int  # 1 to 5 stars
    comment: str
    reviewed_on: date


class ProductOut(BaseModel):
    item: str
    category: str
    image_url: str | None = None
    vendor: VendorOut | None = None
    rating_avg: float | None = None  # average of the reviews, one decimal; None when there are none
    review_count: int = 0
    reviews: list[ReviewOut] = []


class Overview(BaseModel):
    profile: Profile
    orders: list[OrderOut]
    refunds: list[RefundOut]
    tickets: list[TicketOut]
    policies: list[PolicyOut]
    activity: list[ActivityOut]
    products: list[ProductOut]  # the products on these orders: vendor, rating and reviews
