"""create users

Revision ID: c4e7a9d2f6b1
Revises: b8d2f6a1c3e5
Create Date: 2026-12-15 17:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

from module_10.lib.passwords import hash_password


revision: str = 'c4e7a9d2f6b1'
down_revision: Union[str, Sequence[str], None] = 'b8d2f6a1c3e5'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """A `users` table linked to `customers`, plus one starter login per customer.

    Username is the customer id (C001...). The starting password is `<customer id>_123` (C001_123...),
    stored only as a scrypt hash. These are demo passwords: change them before any real use.
    """
    op.create_table(
        'users',
        sa.Column('user_id', sa.Integer(), sa.Identity(always=False), nullable=False),
        sa.Column('username', sa.Text(), nullable=False),
        sa.Column('password_hash', sa.Text(), nullable=False),
        sa.Column('customer_id', sa.Text(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['customer_id'], ['customers.customer_id']),
        sa.PrimaryKeyConstraint('user_id'),
        sa.UniqueConstraint('username', name='users_username_key'),
        sa.UniqueConstraint('customer_id', name='users_customer_id_key'),
    )
    bind = op.get_bind()
    ids = [r[0] for r in bind.execute(sa.text("SELECT customer_id FROM customers ORDER BY customer_id"))]
    users = sa.table(
        'users',
        sa.column('username', sa.Text),
        sa.column('password_hash', sa.Text),
        sa.column('customer_id', sa.Text),
    )
    op.bulk_insert(
        users,
        [{'username': c, 'password_hash': hash_password(f"{c}_123"), 'customer_id': c} for c in ids],
    )
    # The MCP role reads every table by default, but it has no business seeing password hashes.
    op.execute("""
        DO $$
        BEGIN
            IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'mcp') THEN
                REVOKE ALL ON public.users FROM mcp;
                GRANT SELECT (user_id, username, customer_id, created_at) ON public.users TO mcp;
            END IF;
        END
        $$
    """)


def downgrade() -> None:
    op.drop_table('users')
