"""add mcp call logs

Revision ID: 68941bcb8110
Revises: e029bd4e7730
Create Date: 2026-12-15 11:42:06.172023

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = '68941bcb8110'
down_revision: Union[str, Sequence[str], None] = 'e029bd4e7730'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table('mcp_call_logs',
    sa.Column('id', sa.BigInteger(), autoincrement=True, nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('event', sa.Text(), nullable=False),
    sa.Column('request_id', sa.Text(), nullable=True),
    sa.Column('tool_name', sa.Text(), nullable=True),
    sa.Column('customer_id', sa.Text(), nullable=True),
    sa.Column('arguments', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
    sa.Column('success', sa.Boolean(), nullable=True),
    sa.Column('error', sa.Text(), nullable=True),
    sa.Column('duration_ms', sa.Integer(), nullable=True),
    sa.Column('client_ip', sa.Text(), nullable=True),
    sa.CheckConstraint("event IN ('tool_call', 'auth_rejected')", name='mcp_call_logs_event_check'),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index('idx_mcp_call_logs_created', 'mcp_call_logs', ['created_at'], unique=False)
    op.create_index('idx_mcp_call_logs_customer', 'mcp_call_logs', ['customer_id'], unique=False)
    op.create_index('idx_mcp_call_logs_tool', 'mcp_call_logs', ['tool_name'], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index('idx_mcp_call_logs_tool', table_name='mcp_call_logs')
    op.drop_index('idx_mcp_call_logs_customer', table_name='mcp_call_logs')
    op.drop_index('idx_mcp_call_logs_created', table_name='mcp_call_logs')
    op.drop_table('mcp_call_logs')
