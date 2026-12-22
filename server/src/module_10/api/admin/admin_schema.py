from datetime import date, datetime

from pydantic import BaseModel

from module_10.api.customer.customer_schema import ProductOut


class AdminStats(BaseModel):
    customers: int
    orders: int
    refunds: int
    pending_refunds: int  # status "Pending approval"
    processing_refunds: int
    refunded_inr: float  # sum of completed refunds
    tickets: int
    high_priority_tickets: int


class AdminRefund(BaseModel):
    refund_id: str
    customer_id: str
    customer_name: str
    order_id: str
    item: str | None = None
    category: str | None = None
    amount_inr: float
    status: str
    requested_on: date
    decided_by: str | None = None
    reason: str
    image_url: str | None = None


class AdminTicket(BaseModel):
    id: int
    customer_id: str
    customer_name: str
    type: str
    summary: str
    priority: str
    created: datetime


class AdminCustomer(BaseModel):
    customer_id: str
    name: str
    email: str
    city: str
    preferred_language: str
    orders: int
    refunds: int
    tickets: int
    spent_inr: float


class AdminActivity(BaseModel):
    id: int
    customer_id: str | None = None
    tool: str
    success: bool | None = None
    created_at: datetime


class AdminOverview(BaseModel):
    stats: AdminStats
    refunds: list[AdminRefund]
    tickets: list[AdminTicket]
    customers: list[AdminCustomer]
    activity: list[AdminActivity]
    products: list[ProductOut]  # the products on the refund requests
