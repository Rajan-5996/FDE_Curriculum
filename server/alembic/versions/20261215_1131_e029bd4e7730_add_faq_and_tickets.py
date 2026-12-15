"""add faq and tickets

Revision ID: e029bd4e7730
Revises: 2c107911254e
Create Date: 2026-12-15 11:31:03.928162

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'e029bd4e7730'
down_revision: Union[str, Sequence[str], None] = '2c107911254e'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table('faq',
    sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
    sa.Column('question', sa.Text(), nullable=False),
    sa.Column('answer', sa.Text(), nullable=False),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_table('tickets',
    sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
    sa.Column('customer_id', sa.Text(), nullable=False),
    sa.Column('type', sa.Text(), nullable=False),
    sa.Column('summary', sa.Text(), nullable=False),
    sa.Column('priority', sa.Text(), server_default='normal', nullable=False),
    sa.Column('created', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.CheckConstraint("priority IN ('normal', 'high')", name='tickets_priority_check'),
    sa.CheckConstraint("type IN ('complaint', 'human_agent')", name='tickets_type_check'),
    sa.ForeignKeyConstraint(['customer_id'], ['customers.customer_id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index('idx_tickets_customer', 'tickets', ['customer_id'], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index('idx_tickets_customer', table_name='tickets')
    op.drop_table('tickets')
    op.drop_table('faq')
