from datetime import date
from decimal import Decimal

from sqlalchemy import CheckConstraint, Date, ForeignKey, Index, Numeric, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from module_10.db.base import Base


class Refund(Base):
    __tablename__ = "refunds"
    __table_args__ = (
        CheckConstraint("amount_inr > 0", name="refunds_amount_check"),
        CheckConstraint(
            "status IN ('Completed', 'Rejected', 'Processing', 'Pending approval')",
            name="refunds_status_check",
        ),
        Index("idx_refunds_order", "order_id"),
        Index("idx_refunds_customer", "customer_id"),
    )

    refund_id: Mapped[str] = mapped_column(Text, primary_key=True)
    order_id: Mapped[str] = mapped_column(ForeignKey("orders.order_id"))
    customer_id: Mapped[str] = mapped_column(ForeignKey("customers.customer_id"))
    amount_inr: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    status: Mapped[str] = mapped_column(Text)
    requested_on: Mapped[date] = mapped_column(Date)
    decided_by: Mapped[str | None] = mapped_column(Text)
    reason: Mapped[str] = mapped_column(Text)

    order: Mapped["Order"] = relationship(back_populates="refunds")  # noqa: F821
    customer: Mapped["Customer"] = relationship(back_populates="refunds")  # noqa: F821
