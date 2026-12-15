from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from module_10.db.base import Base


class Ticket(Base):
    __tablename__ = "tickets"
    __table_args__ = (
        CheckConstraint("type IN ('complaint', 'human_agent')", name="tickets_type_check"),
        CheckConstraint("priority IN ('normal', 'high')", name="tickets_priority_check"),
        Index("idx_tickets_customer", "customer_id"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    customer_id: Mapped[str] = mapped_column(ForeignKey("customers.customer_id"))
    type: Mapped[str] = mapped_column(Text)
    summary: Mapped[str] = mapped_column(Text)
    priority: Mapped[str] = mapped_column(Text, server_default="normal")
    created: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
