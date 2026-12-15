"""let the mcp role insert refunds

Revision ID: b8d2f6a1c3e5
Revises: a3c9e1f4b7d2
Create Date: 2026-12-15 16:00:00.000000

"""
from typing import Sequence, Union

from alembic import op


revision: str = 'b8d2f6a1c3e5'
down_revision: Union[str, Sequence[str], None] = 'a3c9e1f4b7d2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# Tables the `request_refund` MCP tool writes to (add a line here when a new write tool needs one).
TABLES = ("refunds",)


def upgrade() -> None:
    """The `request_refund` tool creates a refund row after a person approved it. INSERT only."""
    for table in TABLES:
        op.execute(f"GRANT INSERT ON public.{table} TO mcp")


def downgrade() -> None:
    for table in TABLES:
        op.execute(f"REVOKE INSERT ON public.{table} FROM mcp")
