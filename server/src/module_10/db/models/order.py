from datetime import date
from decimal import Decimal

from sqlalchemy import CheckConstraint, Date, ForeignKey, Index, Numeric, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from module_10.db.base import Base


class Order(Base):
    __tablename__ = "orders"
    __table_args__ = (
        CheckConstraint("amount_inr > 0", name="orders_amount_check"),
        CheckConstraint(
            "status IN ('Delivered', 'Shipped', 'Cancelled')", name="orders_status_check"
        ),
        CheckConstraint(
            "status <> 'Delivered' OR delivered_date IS NOT NULL",
            name="orders_delivered_date_check",
        ),
        Index("idx_orders_customer", "customer_id"),
    )

    order_id: Mapped[str] = mapped_column(Text, primary_key=True)
    customer_id: Mapped[str] = mapped_column(ForeignKey("customers.customer_id"))
    item: Mapped[str] = mapped_column(Text)
    category: Mapped[str] = mapped_column(ForeignKey("policy.category"))
    amount_inr: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    status: Mapped[str] = mapped_column(Text)
    delivered_date: Mapped[date | None] = mapped_column(Date)

    customer: Mapped["Customer"] = relationship(back_populates="orders")  # noqa: F821
    policy: Mapped["Policy"] = relationship(back_populates="orders")  # noqa: F821
    refunds: Mapped[list["Refund"]] = relationship(back_populates="order")  # noqa: F821
