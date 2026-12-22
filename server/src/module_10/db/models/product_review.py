from datetime import date

from sqlalchemy import CheckConstraint, Date, ForeignKey, Index, Text
from sqlalchemy.orm import Mapped, mapped_column

from module_10.db.base import Base


class ProductReview(Base):
    """One person's star rating (1 to 5) and comment on a product."""

    __tablename__ = "product_reviews"
    __table_args__ = (
        CheckConstraint("rating BETWEEN 1 AND 5", name="product_reviews_rating_check"),
        Index("idx_product_reviews_item", "item"),
    )

    review_id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    item: Mapped[str] = mapped_column(ForeignKey("products.item", ondelete="CASCADE"))
    reviewer: Mapped[str] = mapped_column(Text)
    rating: Mapped[int]
    comment: Mapped[str] = mapped_column(Text)
    reviewed_on: Mapped[date] = mapped_column(Date)
