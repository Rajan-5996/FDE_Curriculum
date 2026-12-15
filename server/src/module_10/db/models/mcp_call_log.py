from datetime import datetime

from sqlalchemy import BigInteger, Boolean, CheckConstraint, DateTime, Index, Integer, Text, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from module_10.db.base import Base


class McpCallLog(Base):
    """One row per MCP server event: a tool call, or a request rejected by the auth middleware.

    Written by the mcp-server project; the table is owned (migrated) here.
    """

    __tablename__ = "mcp_call_logs"
    __table_args__ = (
        CheckConstraint("event IN ('tool_call', 'auth_rejected')", name="mcp_call_logs_event_check"),
        Index("idx_mcp_call_logs_created", "created_at"),
        Index("idx_mcp_call_logs_tool", "tool_name"),
        Index("idx_mcp_call_logs_customer", "customer_id"),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    event: Mapped[str] = mapped_column(Text)
    request_id: Mapped[str | None] = mapped_column(Text)  # the signed request's nonce
    tool_name: Mapped[str | None] = mapped_column(Text)
    customer_id: Mapped[str | None] = mapped_column(Text)  # not a foreign key: may be unknown
    arguments: Mapped[dict | None] = mapped_column(JSONB)
    success: Mapped[bool | None] = mapped_column(Boolean)
    error: Mapped[str | None] = mapped_column(Text)
    duration_ms: Mapped[int | None] = mapped_column(Integer)
    client_ip: Mapped[str | None] = mapped_column(Text)
