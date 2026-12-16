import os

import uvicorn

from module_10.api.app import *
from module_10.api.app import API_PREFIX, DOCS_URL, OPENAPI_URL, ROUTE_MODULES, app, lifespan

if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host=os.environ.get("API_HOST", "127.0.0.1"),
        port=int(os.environ.get("API_PORT", "8000")),
        loop="module_10.event_loop:selector_loop",
        server_header=False,
        proxy_headers=True,
        forwarded_allow_ips="*",
    )
