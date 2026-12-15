"""create bifrost role

Revision ID: 2ab88e8e701f
Revises: 7ff6a84a6092
Create Date: 2026-12-15 13:21:58.821118

"""
from typing import Sequence, Union

import re

from alembic import op
import sqlalchemy as sa

from module_10.config import BIFROST_DB_PASSWORD


revision: str = '2ab88e8e701f'
down_revision: Union[str, Sequence[str], None] = '7ff6a84a6092'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Create the `bifrost` role. Its default schema is `gateway`, so Bifrost creates its tables there.

    Needs a database user that may create roles (for example postgres). The password comes from
    BIFROST_DB_PASSWORD and must match POSTGRES_PASSWORD in infra/bifrost/.env.
    """
    if not re.fullmatch(r"[A-Za-z0-9_-]{16,}", BIFROST_DB_PASSWORD):
        raise RuntimeError(
            "Set BIFROST_DB_PASSWORD in .env: at least 16 characters, letters, digits, _ or - only"
        )
    op.execute(
        f"""
        DO $$
        BEGIN
            IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'bifrost') THEN
                CREATE ROLE bifrost LOGIN PASSWORD '{BIFROST_DB_PASSWORD}';
            ELSE
                ALTER ROLE bifrost LOGIN PASSWORD '{BIFROST_DB_PASSWORD}';
            END IF;
            EXECUTE format('GRANT CONNECT ON DATABASE %I TO bifrost', current_database());
            EXECUTE format(
                'ALTER ROLE bifrost IN DATABASE %I SET search_path = gateway', current_database()
            );
        END
        $$
        """
    )
    op.execute("ALTER SCHEMA gateway OWNER TO bifrost")
    op.execute("REVOKE ALL ON SCHEMA public FROM bifrost")


def downgrade() -> None:
    """Drop the role. Fails while Bifrost still owns tables in `gateway`."""
    op.execute("ALTER SCHEMA gateway OWNER TO CURRENT_USER")
    op.execute("DROP OWNED BY bifrost")
    op.execute("DROP ROLE IF EXISTS bifrost")
