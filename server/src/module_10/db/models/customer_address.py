from sqlalchemy import Boolean, CheckConstraint, ForeignKey, Index, Text, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from module_10.db.base import Base


class CustomerAddress(Base):
    """A saved delivery address. A customer has up to ten; at most one is the default."""

    __tablename__ = "customer_addresses"
    __table_args__ = (
        CheckConstraint("postal_code ~ '^[0-9]{6}$'", name="customer_addresses_postal_code_check"),
        Index("idx_customer_addresses_customer", "customer_id"),
        Index(
            "uq_customer_addresses_one_default",
            "customer_id",
            unique=True,
            postgresql_where=text("is_default"),
        ),
    )

    address_id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    customer_id: Mapped[str] = mapped_column(ForeignKey("customers.customer_id", ondelete="CASCADE"))
    label: Mapped[str] = mapped_column(Text)
    recipient: Mapped[str] = mapped_column(Text)
    phone: Mapped[str | None] = mapped_column(Text)
    line1: Mapped[str] = mapped_column(Text)
    line2: Mapped[str | None] = mapped_column(Text)
    city: Mapped[str] = mapped_column(Text)
    state: Mapped[str] = mapped_column(Text)
    postal_code: Mapped[str] = mapped_column(Text)
    is_default: Mapped[bool] = mapped_column(Boolean, server_default=text("false"))

    customer: Mapped["Customer"] = relationship(back_populates="addresses")  # noqa: F821
