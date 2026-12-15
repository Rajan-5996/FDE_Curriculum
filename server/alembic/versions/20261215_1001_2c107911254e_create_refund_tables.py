"""create refund tables

Revision ID: 2c107911254e
Revises: 
Create Date: 2026-12-15 10:01:43.944724

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '2c107911254e'
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table('customers',
    sa.Column('customer_id', sa.Text(), nullable=False),
    sa.Column('name', sa.Text(), nullable=False),
    sa.Column('email', sa.Text(), nullable=False),
    sa.Column('city', sa.Text(), nullable=False),
    sa.Column('preferred_language', sa.Text(), nullable=False),
    sa.PrimaryKeyConstraint('customer_id')
    )
    op.create_table('policy',
    sa.Column('category', sa.Text(), nullable=False),
    sa.Column('window_days', sa.Integer(), nullable=False),
    sa.Column('refundable', sa.Boolean(), nullable=False),
    sa.Column('notes', sa.Text(), nullable=True),
    sa.Column('manager_approval_above_inr', sa.Numeric(precision=12, scale=2), nullable=False),
    sa.CheckConstraint('manager_approval_above_inr >= 0', name='policy_manager_approval_check'),
    sa.CheckConstraint('window_days >= 0', name='policy_window_days_check'),
    sa.PrimaryKeyConstraint('category')
    )
    op.create_table('orders',
    sa.Column('order_id', sa.Text(), nullable=False),
    sa.Column('customer_id', sa.Text(), nullable=False),
    sa.Column('item', sa.Text(), nullable=False),
    sa.Column('category', sa.Text(), nullable=False),
    sa.Column('amount_inr', sa.Numeric(precision=12, scale=2), nullable=False),
    sa.Column('status', sa.Text(), nullable=False),
    sa.Column('delivered_date', sa.Date(), nullable=True),
    sa.CheckConstraint("status <> 'Delivered' OR delivered_date IS NOT NULL", name='orders_delivered_date_check'),
    sa.CheckConstraint("status IN ('Delivered', 'Shipped', 'Cancelled')", name='orders_status_check'),
    sa.CheckConstraint('amount_inr > 0', name='orders_amount_check'),
    sa.ForeignKeyConstraint(['category'], ['policy.category'], ),
    sa.ForeignKeyConstraint(['customer_id'], ['customers.customer_id'], ),
    sa.PrimaryKeyConstraint('order_id')
    )
    op.create_index('idx_orders_customer', 'orders', ['customer_id'], unique=False)
    op.create_table('refunds',
    sa.Column('refund_id', sa.Text(), nullable=False),
    sa.Column('order_id', sa.Text(), nullable=False),
    sa.Column('customer_id', sa.Text(), nullable=False),
    sa.Column('amount_inr', sa.Numeric(precision=12, scale=2), nullable=False),
    sa.Column('status', sa.Text(), nullable=False),
    sa.Column('requested_on', sa.Date(), nullable=False),
    sa.Column('decided_by', sa.Text(), nullable=True),
    sa.Column('reason', sa.Text(), nullable=False),
    sa.CheckConstraint("status IN ('Completed', 'Rejected', 'Processing', 'Pending approval')", name='refunds_status_check'),
    sa.CheckConstraint('amount_inr > 0', name='refunds_amount_check'),
    sa.ForeignKeyConstraint(['customer_id'], ['customers.customer_id'], ),
    sa.ForeignKeyConstraint(['order_id'], ['orders.order_id'], ),
    sa.PrimaryKeyConstraint('refund_id')
    )
    op.create_index('idx_refunds_customer', 'refunds', ['customer_id'], unique=False)
    op.create_index('idx_refunds_order', 'refunds', ['order_id'], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index('idx_refunds_order', table_name='refunds')
    op.drop_index('idx_refunds_customer', table_name='refunds')
    op.drop_table('refunds')
    op.drop_index('idx_orders_customer', table_name='orders')
    op.drop_table('orders')
    op.drop_table('policy')
    op.drop_table('customers')
