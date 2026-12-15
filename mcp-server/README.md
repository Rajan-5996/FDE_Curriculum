# mcp-server

MCP server for the refund agent. It exposes the tools that the agent skills (`server/src/module_10/agent/skills/`) call, backed by the same Postgres database as the `server` project (same `DATABASE_URL`). Transport: streamable HTTP.

## Tools

| Tool | Used by skill | What it does |
|---|---|---|
| `check_eligibility(order_id)` | refund-handling | Returns a code: `eligible`, `window_expired`, `non_refundable`, `not_delivered`, `already_requested` or `not_found`. Changes nothing. |
| `refund_status(order_id="")` | refund-handling | The customer's latest 5 refunds, optionally for one order. |
| `order_status(order_id="")` | order-support | One order, or the latest 5 when `order_id` is empty. |
| `search_policy(query)` | policy-faq | Policy rules plus the best matching FAQ entries. |
| `create_ticket(ticket_type, summary, priority="normal")` | escalation | Raises a `complaint` or `human_agent` ticket. Duplicates return the existing ticket. |

Recording a refund decision is deliberately not a tool. It belongs in the agent graph, after human approval.

## Setup

```bash
cd mcp-server
uv sync
cp .env.example .env     # set DATABASE_URL (same as server/.env) and MCP_AUTH_TOKEN
```

Generate the token with `python -c "import secrets; print(secrets.token_urlsafe(48))"`. The same token goes into the gateway's `server/infra/bifrost/.env` as `MCP_REFUND_AUTHORIZATION=Bearer <token>`.

The tables (`orders`, `refunds`, `policy`, `faq`, `tickets`, `customers`, `mcp_call_logs`) come from the `server` project's migrations: run `uv run alembic upgrade head` in `server/` first.

## Run

```bash
uv run mcp-server        # http://127.0.0.1:8100/mcp (in Docker Compose it runs inside the network)
```

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | SQLAlchemy URL, same database as `server` |
| `MCP_AUTH_TOKEN` | Fixed bearer token every caller must send, at least 32 characters |
| `MCP_HOST`, `MCP_PORT` | Bind address, default `127.0.0.1:8100`. Docker Compose sets `0.0.0.0` inside the container; the port is not published on your machine |

## Authentication

Every request needs `Authorization: Bearer <MCP_AUTH_TOKEN>`; otherwise the answer is 401 and the attempt is logged. The token is compared in constant time (`src/mcp_server/auth.py`).

Customer-scoped tools read the customer from the `X-MCP-Customer-Id` header, never from tool arguments. The gateway forwards that header from its own caller (`allowed_extra_headers` in its config), and it is not signed. So anyone holding the token can claim any customer: keep the token secret, and because the server listens on all interfaces, keep the port closed to other machines (firewall).

## Through the Bifrost gateway

`server/infra/bifrost/config.json` registers this server as the MCP client `refund_agent` (URL and token come from `MCP_REFUND_URL` and `MCP_REFUND_AUTHORIZATION` in the gateway's `.env`). The virtual key `module-10-app` is allowed to use it. Tools show up in the gateway prefixed with the client name, for example `refund_agent_check_eligibility`.

## Call logs

Every tool call and every rejected request is written to the `mcp_call_logs` table (model and migration live in `server/`):

| Column | Meaning |
|---|---|
| `event` | `tool_call` or `auth_rejected` |
| `tool_name`, `customer_id`, `arguments` | What was called, for whom, with what (JSONB) |
| `success`, `error`, `duration_ms` | Outcome and timing |
| `client_ip` | For rejected requests |

The token is never stored. A failure to write a log row is reported in the process log and does not fail the request.
