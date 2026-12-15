"""Settings loaded from mcp-server/.env."""

import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[2] / ".env")

DATABASE_URL = os.environ["DATABASE_URL"]

# Fixed bearer token every caller (the Bifrost gateway) must send.
MCP_AUTH_TOKEN = os.environ.get("MCP_AUTH_TOKEN", "").strip()
if len(MCP_AUTH_TOKEN) < 32 or MCP_AUTH_TOKEN.startswith("change-me"):
    raise RuntimeError("Set MCP_AUTH_TOKEN in .env to a random secret of at least 32 characters")

MCP_HOST = os.environ.get("MCP_HOST", "127.0.0.1")
MCP_PORT = int(os.environ.get("MCP_PORT", "8100"))
