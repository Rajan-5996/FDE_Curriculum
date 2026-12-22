"""FastAPI app. Every feature's routes are mounted under /api/agent/v1.

Run: uv run uvicorn module_10.api.app:app --reload --no-server-header
"""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from module_10.agent.graph import build_graph
from module_10.agent.inference import load_models
from module_10.agent.nodes.worker import load_gateway_tools
from module_10.agent.core.persistence import open_persistence
from module_10.api.admin.admin_route import admin_routes
from module_10.api.approvals.approval_route import approval_routes
from module_10.api.auth.auth_route import auth_routes
from module_10.api.chat.chat_route import chat_routes
from module_10.api.customer.customer_route import customer_routes
from module_10.api.health.health_route import health_routes
from module_10.config import CORS_ORIGINS
from module_10.lib.route import assert_routes_guarded, build_router
from module_10.lib.security_headers import SecurityHeadersMiddleware

API_PREFIX = "/api/agent/v1"
DOCS_URL = f"{API_PREFIX}/docs"
OPENAPI_URL = f"{API_PREFIX}/openapi.json"

ROUTE_MODULES = [health_routes, auth_routes, chat_routes, approval_routes, customer_routes, admin_routes]

assert_routes_guarded(ROUTE_MODULES)

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load Laya and Qwen once at startup and open the Postgres checkpointer and store.

    Requests share them: use `request.app.state.graph`.
    """
    async with load_models(), open_persistence() as (checkpointer, store):
        app.state.graph = build_graph(checkpointer, store)
        try:
            await load_gateway_tools()
        except Exception:
            logging.getLogger(__name__).warning("gateway tools not loaded at startup", exc_info=True)
        yield


app = FastAPI(
    title="module-10 agent API", docs_url=DOCS_URL, openapi_url=OPENAPI_URL, lifespan=lifespan
)

app.add_middleware(SecurityHeadersMiddleware, docs_paths=(DOCS_URL, OPENAPI_URL))
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "x-bf-vk"],
)

for module in ROUTE_MODULES:
    app.include_router(build_router(module), prefix=API_PREFIX)
