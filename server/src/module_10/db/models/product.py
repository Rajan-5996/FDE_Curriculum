from sqlalchemy import ForeignKey, Text
from sqlalchemy.orm import Mapped, mapped_column

from module_10.db.base import Base


class Product(Base):
    """The catalogue entry behind an order's `item` name: its category and a picture."""

    __tablename__ = "products"

    item: Mapped[str] = mapped_column(Text, primary_key=True)
    category: Mapped[str] = mapped_column(ForeignKey("policy.category"))
    image_url: Mapped[str | None] = mapped_column(Text)
    image_source: Mapped[str | None] = mapped_column(Text)  # the page the picture comes from, for credit
    vendor_id: Mapped[int | None] = mapped_column(ForeignKey("vendors.vendor_id"))
