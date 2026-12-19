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


class RefundOut(BaseModel):
    refund_id: str
    order_id: str
    item: str | None = None
    amount_inr: float
    status: str
    requested_on: date
    decided_by: str | None = None
    reason: str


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


class Overview(BaseModel):
    profile: Profile
    orders: list[OrderOut]
    refunds: list[RefundOut]
    tickets: list[TicketOut]
    policies: list[PolicyOut]
    activity: list[ActivityOut]
