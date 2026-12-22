from sqlalchemy import Integer, Text
from sqlalchemy.orm import Mapped, mapped_column

from module_10.db.base import Base


class Vendor(Base):
    """A seller that supplies products. Demo data: the vendors are fictional."""

    __tablename__ = "vendors"

    vendor_id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(Text, unique=True)
    city: Mapped[str] = mapped_column(Text)
    state: Mapped[str] = mapped_column(Text)
    email: Mapped[str] = mapped_column(Text)
    phone: Mapped[str] = mapped_column(Text)
    since_year: Mapped[int] = mapped_column(Integer)
    specialty: Mapped[str] = mapped_column(Text)
