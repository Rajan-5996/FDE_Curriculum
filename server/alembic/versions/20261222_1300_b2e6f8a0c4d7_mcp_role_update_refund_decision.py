"""let the mcp role settle the refund row of an approved request

Revision ID: b2e6f8a0c4d7
Revises: a1d5e7f9b3c6
Create Date: 2026-12-22 13:00:00.000000

"""
from typing import Sequence, Union

from alembic import op


revision: str = 'b2e6f8a0c4d7'
down_revision: Union[str, Sequence[str], None] = 'a1d5e7f9b3c6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# Only the columns the approved `request_refund` call changes on the waiting row; nothing else is updatable.
COLUMNS = "status, decided_by, reason, amount_inr"


def upgrade() -> None:
    """A refund request is written as a "Pending approval" row when it pauses; approving it updates that row."""
    op.execute(f"GRANT UPDATE ({COLUMNS}) ON public.refunds TO mcp")


def downgrade() -> None:
    op.execute(f"REVOKE UPDATE ({COLUMNS}) ON public.refunds FROM mcp")
