from sqlalchemy import Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from module_10.db.base import Base


class Customer(Base):
    __tablename__ = "customers"

    customer_id: Mapped[str] = mapped_column(Text, primary_key=True)
    name: Mapped[str] = mapped_column(Text)
    email: Mapped[str] = mapped_column(Text)
    city: Mapped[str] = mapped_column(Text)
    preferred_language: Mapped[str] = mapped_column(Text)

    orders: Mapped[list["Order"]] = relationship(back_populates="customer")  # noqa: F821
    refunds: Mapped[list["Refund"]] = relationship(back_populates="customer")  # noqa: F821
    addresses: Mapped[list["CustomerAddress"]] = relationship(  # noqa: F821
        back_populates="customer", cascade="all, delete-orphan"
    )
    user: Mapped["User | None"] = relationship(back_populates="customer", uselist=False)  # noqa: F821
