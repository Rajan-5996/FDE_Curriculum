"""FastAPI app. Every feature's routes are mounted under /api/agent/v1.

Run: uv run uvicorn module_10.api.app:app --reload --no-server-header
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from module_10.api.health.health_route import health_routes
from module_10.config import CORS_ORIGINS
from module_10.lib.route import assert_routes_guarded, build_router
from module_10.lib.security_headers import SecurityHeadersMiddleware

API_PREFIX = "/api/agent/v1"
DOCS_URL = f"{API_PREFIX}/docs"
OPENAPI_URL = f"{API_PREFIX}/openapi.json"

ROUTE_MODULES = [health_routes]

assert_routes_guarded(ROUTE_MODULES)

app = FastAPI(title="module-10 agent API", docs_url=DOCS_URL, openapi_url=OPENAPI_URL)

# Added first = inner. CORS is added last so it is outermost and also answers preflights.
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
