"""create products

Revision ID: f7b3d5e9a2c4
Revises: e6a2c4d8f1b3
Create Date: 2026-12-22 11:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'f7b3d5e9a2c4'
down_revision: Union[str, Sequence[str], None] = 'e6a2c4d8f1b3'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """One row per product name used on orders, with a picture. Filled by module_10.scripts.seed_products."""
    op.create_table(
        'products',
        sa.Column('item', sa.Text(), nullable=False),
        sa.Column('category', sa.Text(), nullable=False),
        sa.Column('image_url', sa.Text(), nullable=True),
        sa.Column('image_source', sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(['category'], ['policy.category']),
        sa.PrimaryKeyConstraint('item'),
    )
    op.execute("""
        DO $$
        BEGIN
            IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'mcp') THEN
                GRANT SELECT ON public.products TO mcp;
            END IF;
        END
        $$
    """)


def downgrade() -> None:
    op.drop_table('products')
