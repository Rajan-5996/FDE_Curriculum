"""add user roles and login sessions

Revision ID: d5f1b3a7c9e2
Revises: c4e7a9d2f6b1
Create Date: 2026-12-15 18:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

from module_10.config import ADMIN_PASSWORD
from module_10.lib.passwords import hash_password


revision: str = 'd5f1b3a7c9e2'
down_revision: Union[str, Sequence[str], None] = 'c4e7a9d2f6b1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Two roles: `user` (a customer who talks to the agent) and `admin` (approves refunds and tickets).

    - `users.role`: every existing login becomes a `user`.
    - `users.customer_id` is now optional, because an admin is not a customer. The check constraint keeps
      the rule tight: a `user` always has a customer, an `admin` never does.
    - `auth_sessions` stores one row per login: the SHA-256 of its refresh token, never the token itself.
    - One `admin` login is created, with the password from ADMIN_PASSWORD.
    """
    if len(ADMIN_PASSWORD) < 12:
        raise RuntimeError("Set ADMIN_PASSWORD in server/.env: at least 12 characters")

    op.add_column('users', sa.Column('role', sa.Text(), server_default='user', nullable=False))
    op.create_check_constraint('users_role_check', 'users', "role IN ('admin', 'user')")
    op.alter_column('users', 'customer_id', existing_type=sa.Text(), nullable=True)
    op.create_check_constraint(
        'users_role_customer_check',
        'users',
        "(role = 'user' AND customer_id IS NOT NULL) OR (role = 'admin' AND customer_id IS NULL)",
    )

    op.create_table(
        'auth_sessions',
        sa.Column('session_id', sa.Integer(), sa.Identity(always=False), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('token_hash', sa.Text(), nullable=False),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.user_id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('session_id'),
        sa.UniqueConstraint('token_hash', name='auth_sessions_token_hash_key'),
    )
    op.create_index('idx_auth_sessions_user', 'auth_sessions', ['user_id'])

    op.bulk_insert(
        sa.table(
            'users',
            sa.column('username', sa.Text),
            sa.column('password_hash', sa.Text),
            sa.column('role', sa.Text),
        ),
        [{'username': 'admin', 'password_hash': hash_password(ADMIN_PASSWORD), 'role': 'admin'}],
    )

    # The MCP role reads tables by default; it must not see login sessions.
    op.execute("""
        DO $$
        BEGIN
            IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'mcp') THEN
                REVOKE ALL ON public.auth_sessions FROM mcp;
            END IF;
        END
        $$
    """)


def downgrade() -> None:
    op.drop_table('auth_sessions')
    op.execute("DELETE FROM users WHERE role = 'admin'")
    op.drop_constraint('users_role_customer_check', 'users', type_='check')
    op.alter_column('users', 'customer_id', existing_type=sa.Text(), nullable=False)
    op.drop_constraint('users_role_check', 'users', type_='check')
    op.drop_column('users', 'role')
