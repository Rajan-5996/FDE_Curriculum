from decimal import Decimal

from sqlalchemy import CheckConstraint, Integer, Numeric, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from module_10.db.base import Base


class Policy(Base):
    __tablename__ = "policy"
    __table_args__ = (
        CheckConstraint("window_days >= 0", name="policy_window_days_check"),
        CheckConstraint("manager_approval_above_inr >= 0", name="policy_manager_approval_check"),
    )

    category: Mapped[str] = mapped_column(Text, primary_key=True)
    window_days: Mapped[int] = mapped_column(Integer)
    refundable: Mapped[bool]
    notes: Mapped[str | None] = mapped_column(Text)
    # refunds above this amount need a manager instead of a support lead
    manager_approval_above_inr: Mapped[Decimal] = mapped_column(Numeric(12, 2))

    orders: Mapped[list["Order"]] = relationship(back_populates="policy")  # noqa: F821
