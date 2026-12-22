"""create customer addresses

Revision ID: e6a2c4d8f1b3
Revises: d5f1b3a7c9e2
Create Date: 2026-12-22 10:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'e6a2c4d8f1b3'
down_revision: Union[str, Sequence[str], None] = 'd5f1b3a7c9e2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Saved delivery addresses, owned by a customer. At most one per customer is the default."""
    op.create_table(
        'customer_addresses',
        sa.Column('address_id', sa.Integer(), sa.Identity(always=False), nullable=False),
        sa.Column('customer_id', sa.Text(), nullable=False),
        sa.Column('label', sa.Text(), nullable=False),
        sa.Column('recipient', sa.Text(), nullable=False),
        sa.Column('phone', sa.Text(), nullable=True),
        sa.Column('line1', sa.Text(), nullable=False),
        sa.Column('line2', sa.Text(), nullable=True),
        sa.Column('city', sa.Text(), nullable=False),
        sa.Column('state', sa.Text(), nullable=False),
        sa.Column('postal_code', sa.Text(), nullable=False),
        sa.Column('is_default', sa.Boolean(), server_default=sa.text('false'), nullable=False),
        sa.CheckConstraint("postal_code ~ '^[0-9]{6}$'", name='customer_addresses_postal_code_check'),
        sa.ForeignKeyConstraint(['customer_id'], ['customers.customer_id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('address_id'),
    )
    op.create_index('idx_customer_addresses_customer', 'customer_addresses', ['customer_id'])
    op.create_index(
        'uq_customer_addresses_one_default',
        'customer_addresses',
        ['customer_id'],
        unique=True,
        postgresql_where=sa.text('is_default'),
    )
    # The MCP role reads tables by default; make sure it can read this one too, even if the default
    # privileges did not apply (they only cover tables created by the role that made the mcp role).
    op.execute("""
        DO $$
        BEGIN
            IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'mcp') THEN
                GRANT SELECT ON public.customer_addresses TO mcp;
            END IF;
        END
        $$
    """)


def downgrade() -> None:
    op.drop_index('uq_customer_addresses_one_default', table_name='customer_addresses')
    op.drop_index('idx_customer_addresses_customer', table_name='customer_addresses')
    op.drop_table('customer_addresses')
