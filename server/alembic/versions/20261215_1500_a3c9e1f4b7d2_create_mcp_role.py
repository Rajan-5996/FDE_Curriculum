"""create mcp role

Revision ID: a3c9e1f4b7d2
Revises: 2ab88e8e701f
Create Date: 2026-12-15 15:00:00.000000

"""
from typing import Sequence, Union

import re

from alembic import op

from module_10.config import MCP_DB_PASSWORD


revision: str = 'a3c9e1f4b7d2'
down_revision: Union[str, Sequence[str], None] = '2ab88e8e701f'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# The only tables the MCP server writes to: the audit log and the tickets its `create_ticket` tool makes.
WRITABLE = ("mcp_call_logs", "tickets")


def upgrade() -> None:
    """Create the `mcp` role: read every table in every schema, insert only into `WRITABLE`.

    No UPDATE, DELETE, TRUNCATE or DDL anywhere, and no right to create objects. Tables added later
    in any schema become readable automatically (default privileges for the role that runs this
    migration, and for `bifrost`, which creates the tables in `gateway`).

    Needs a database user that may create roles (for example postgres). The password comes from
    MCP_DB_PASSWORD.
    """
    if not re.fullmatch(r"[A-Za-z0-9_-]{16,}", MCP_DB_PASSWORD):
        raise RuntimeError(
            "Set MCP_DB_PASSWORD in .env: at least 16 characters, letters, digits, _ or - only"
        )
    writable = ", ".join(f"'{t}'" for t in WRITABLE)
    op.execute(
        f"""
        DO $$
        DECLARE
            s text;
            t text;
        BEGIN
            IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'mcp') THEN
                CREATE ROLE mcp LOGIN PASSWORD '{MCP_DB_PASSWORD}'
                    NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
            ELSE
                ALTER ROLE mcp LOGIN PASSWORD '{MCP_DB_PASSWORD}'
                    NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
            END IF;
            EXECUTE format('GRANT CONNECT ON DATABASE %I TO mcp', current_database());

            FOR s IN
                SELECT nspname FROM pg_namespace
                WHERE nspname NOT LIKE 'pg\\_%' AND nspname <> 'information_schema'
            LOOP
                EXECUTE format('GRANT USAGE ON SCHEMA %I TO mcp', s);
                EXECUTE format('REVOKE CREATE ON SCHEMA %I FROM mcp', s);
                EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA %I FROM mcp', s);
                EXECUTE format('GRANT SELECT ON ALL TABLES IN SCHEMA %I TO mcp', s);
                EXECUTE format(
                    'ALTER DEFAULT PRIVILEGES IN SCHEMA %I GRANT SELECT ON TABLES TO mcp', s
                );
            END LOOP;

            -- Tables Bifrost creates later in `gateway` are owned by `bifrost`.
            IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'bifrost') THEN
                ALTER DEFAULT PRIVILEGES FOR ROLE bifrost IN SCHEMA gateway
                    GRANT SELECT ON TABLES TO mcp;
            END IF;

            FOREACH t IN ARRAY ARRAY[{writable}]
            LOOP
                EXECUTE format('GRANT INSERT ON public.%I TO mcp', t);
            END LOOP;
            -- INSERT needs the id sequences of those tables (serial / identity columns).
            EXECUTE (
                SELECT COALESCE(
                    string_agg(format('GRANT USAGE ON SEQUENCE %s TO mcp', seq), '; '),
                    'SELECT 1'
                )
                FROM (
                    SELECT pg_get_serial_sequence('public.' || quote_ident(x), a.attname) AS seq
                    FROM unnest(ARRAY[{writable}]) AS x
                    JOIN pg_attribute a ON a.attrelid = ('public.' || quote_ident(x))::regclass
                    WHERE a.attnum > 0 AND NOT a.attisdropped
                ) q
                WHERE seq IS NOT NULL
            );
        END
        $$
        """
    )


def downgrade() -> None:
    """Drop the role and everything it was granted."""
    op.execute("DROP OWNED BY mcp")
    op.execute("DROP ROLE IF EXISTS mcp")
