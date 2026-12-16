"""Settings loaded from the project-root .env file."""

import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[2] / ".env")

BIFROST_URL = os.environ.get("BIFROST_URL", "http://localhost:8080").rstrip("/")
BIFROST_MODEL = os.environ.get("BIFROST_MODEL", "openrouter/openrouter/free")
BIFROST_API_KEY = os.environ.get("BIFROST_API_KEY", "not-needed")


def _csv(name: str) -> list[str]:
    return [item.strip() for item in os.environ.get(name, "").split(",") if item.strip()]


CORS_ORIGINS = _csv("CORS_ORIGINS")

DATABASE_URL = os.environ.get(
    "DATABASE_URL", "postgresql+psycopg://postgres:root@localhost:5432/module-10"
)

BIFROST_DB_PASSWORD = os.environ.get("BIFROST_DB_PASSWORD", "")
MCP_DB_PASSWORD = os.environ.get("MCP_DB_PASSWORD", "")

AUTH_SECRET = os.environ.get("AUTH_SECRET", "")
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "")
AUTH_COOKIE_NAME = "_ras"
AUTH_ACCESS_MINUTES = int(os.environ.get("AUTH_ACCESS_MINUTES", "15"))
AUTH_REFRESH_DAYS = int(os.environ.get("AUTH_REFRESH_DAYS", "7"))
AUTH_COOKIE_SECURE = os.environ.get("AUTH_COOKIE_SECURE", "true").strip().lower() != "false"
AUTH_COOKIE_SAMESITE = os.environ.get("AUTH_COOKIE_SAMESITE", "lax").strip().lower()

CHAT_TIMEOUT_SECONDS = float(os.environ.get("CHAT_TIMEOUT_SECONDS", "180"))
THREAD_LOCK_WAIT_SECONDS = float(os.environ.get("THREAD_LOCK_WAIT_SECONDS", "30"))

REDIS_URL = os.environ.get("REDIS_URL", "redis://localhost:6379/0")
MEMORY_UPDATE_MINUTES = int(os.environ.get("MEMORY_UPDATE_MINUTES", "30"))
