"""Import every model so `Base.metadata` knows all tables (Alembic relies on this)."""

from module_10.db.models.auth_session import AuthSession
from module_10.db.models.customer import Customer
from module_10.db.models.faq import Faq
from module_10.db.models.mcp_call_log import McpCallLog
from module_10.db.models.order import Order
from module_10.db.models.policy import Policy
from module_10.db.models.refund import Refund
from module_10.db.models.ticket import Ticket
from module_10.db.models.user import User

__all__ = ["AuthSession", "Customer", "Faq", "McpCallLog", "Order", "Policy", "Refund", "Ticket", "User"]
