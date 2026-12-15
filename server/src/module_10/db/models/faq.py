from sqlalchemy import Text
from sqlalchemy.orm import Mapped, mapped_column

from module_10.db.base import Base


class Faq(Base):
    __tablename__ = "faq"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    question: Mapped[str] = mapped_column(Text)
    answer: Mapped[str] = mapped_column(Text)
