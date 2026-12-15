"""Fixed bearer-token authentication (pure ASGI middleware).

Callers (the Bifrost gateway, or the server directly) send `Authorization: Bearer <MCP_AUTH_TOKEN>`.
The token is compared in constant time; anything else gets 401 and is written to `mcp_call_logs`.

The customer id comes from the `X-MCP-Customer-Id` header. It is NOT signed: it is forwarded by the
gateway from its own caller, so only holders of the gateway's virtual key can set it, and anyone
holding this token can claim any customer. Keep the token secret and the port off public networks.
"""

import hmac
import json

from mcp_server import call_log


class BearerAuthMiddleware:
    def __init__(self, app, token: str) -> None:
        self.app = app
        self.expected = f"Bearer {token}".encode()

    async def __call__(self, scope, receive, send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        headers = {k.decode().lower(): v.decode("latin-1") for k, v in scope["headers"]}
        sent = headers.get("authorization", "")
        if hmac.compare_digest(sent.encode(), self.expected):
            await self.app(scope, receive, send)
            return

        client = scope.get("client")
        await call_log.arecord(
            event="auth_rejected",
            customer_id=headers.get("x-mcp-customer-id"),
            error="missing token" if not sent else "bad token",
            client_ip=client[0] if client else None,
        )
        payload = json.dumps({"error": "unauthorized"}).encode()
        await send(
            {
                "type": "http.response.start",
                "status": 401,
                "headers": [
                    (b"content-type", b"application/json"),
                    (b"content-length", str(len(payload)).encode()),
                ],
            }
        )
        await send({"type": "http.response.body", "body": payload})
