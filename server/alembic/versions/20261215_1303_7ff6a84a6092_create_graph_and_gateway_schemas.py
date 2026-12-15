"""create graph and gateway schemas

Revision ID: 7ff6a84a6092
Revises: 68941bcb8110
Create Date: 2026-12-15 13:03:45.790540

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '7ff6a84a6092'
down_revision: Union[str, Sequence[str], None] = '68941bcb8110'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.execute("CREATE SCHEMA IF NOT EXISTS graph")
    op.execute("CREATE SCHEMA IF NOT EXISTS gateway")


def downgrade() -> None:
    """Downgrade schema."""
    op.execute("DROP SCHEMA IF EXISTS gateway")
    op.execute("DROP SCHEMA IF EXISTS graph")
