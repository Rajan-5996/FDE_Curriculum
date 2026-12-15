"""Import every model so `Base.metadata` knows all tables (Alembic relies on this)."""

from module_10.db.models.customer import Customer
from module_10.db.models.order import Order
from module_10.db.models.policy import Policy
from module_10.db.models.refund import Refund

__all__ = ["Customer", "Order", "Policy", "Refund"]
