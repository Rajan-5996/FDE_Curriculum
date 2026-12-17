"""Settings loaded from mcp-server/.env."""

import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[2] / ".env")

DATABASE_URL = os.environ["DATABASE_URL"]

MCP_AUTH_TOKEN = os.environ.get("MCP_AUTH_TOKEN", "").strip()
if len(MCP_AUTH_TOKEN) < 32 or MCP_AUTH_TOKEN.startswith("change-me"):
    raise RuntimeError("Set MCP_AUTH_TOKEN in .env to a random secret of at least 32 characters")

# Cache for the read-only tools (see cache.py). Leave REDIS_URL empty to run without it.
REDIS_URL = os.environ.get("REDIS_URL", "").strip()
CACHE_TTL_SECONDS = int(os.environ.get("CACHE_TTL_SECONDS", "60"))  # orders, refunds, eligibility
CACHE_POLICY_TTL_SECONDS = int(os.environ.get("CACHE_POLICY_TTL_SECONDS", "600"))  # policy rules and FAQ

MCP_HOST = os.environ.get("MCP_HOST", "127.0.0.1")
MCP_PORT = int(os.environ.get("MCP_PORT", "8100"))
