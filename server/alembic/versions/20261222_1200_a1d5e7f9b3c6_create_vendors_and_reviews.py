"""create vendors and product reviews

Revision ID: a1d5e7f9b3c6
Revises: f7b3d5e9a2c4
Create Date: 2026-12-22 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'a1d5e7f9b3c6'
down_revision: Union[str, Sequence[str], None] = 'f7b3d5e9a2c4'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Vendors, the vendor of each product, and people's star ratings and comments on products."""
    op.create_table(
        'vendors',
        sa.Column('vendor_id', sa.Integer(), sa.Identity(always=False), nullable=False),
        sa.Column('name', sa.Text(), nullable=False),
        sa.Column('city', sa.Text(), nullable=False),
        sa.Column('state', sa.Text(), nullable=False),
        sa.Column('email', sa.Text(), nullable=False),
        sa.Column('phone', sa.Text(), nullable=False),
        sa.Column('since_year', sa.Integer(), nullable=False),
        sa.Column('specialty', sa.Text(), nullable=False),
        sa.PrimaryKeyConstraint('vendor_id'),
        sa.UniqueConstraint('name', name='vendors_name_key'),
    )
    op.add_column('products', sa.Column('vendor_id', sa.Integer(), nullable=True))
    op.create_foreign_key('products_vendor_id_fkey', 'products', 'vendors', ['vendor_id'], ['vendor_id'])
    op.create_table(
        'product_reviews',
        sa.Column('review_id', sa.Integer(), sa.Identity(always=False), nullable=False),
        sa.Column('item', sa.Text(), nullable=False),
        sa.Column('reviewer', sa.Text(), nullable=False),
        sa.Column('rating', sa.Integer(), nullable=False),
        sa.Column('comment', sa.Text(), nullable=False),
        sa.Column('reviewed_on', sa.Date(), nullable=False),
        sa.CheckConstraint('rating BETWEEN 1 AND 5', name='product_reviews_rating_check'),
        sa.ForeignKeyConstraint(['item'], ['products.item'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('review_id'),
    )
    op.create_index('idx_product_reviews_item', 'product_reviews', ['item'])
    op.execute("""
        DO $$
        BEGIN
            IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'mcp') THEN
                GRANT SELECT ON public.vendors, public.product_reviews TO mcp;
            END IF;
        END
        $$
    """)


def downgrade() -> None:
    op.drop_index('idx_product_reviews_item', table_name='product_reviews')
    op.drop_table('product_reviews')
    op.drop_constraint('products_vendor_id_fkey', 'products', type_='foreignkey')
    op.drop_column('products', 'vendor_id')
    op.drop_table('vendors')
