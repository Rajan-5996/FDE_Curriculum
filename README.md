# Refund Agent

A refund-support agent. A LangGraph agent talks to LLMs through a Bifrost gateway, reads customer, order, policy and refund data from Postgres, and is exposed over a FastAPI API. A Next.js app is the front end.

```
module-10/
├── client/      Next.js 16 front end (TypeScript, Tailwind, App Router)
├── server/      Python back end: API, agent, database, gateway config
└── mcp-server/  MCP server with the agent's tools, same database (see its README)
```

## How it fits together

```
client (Next.js :3000) ──▶ FastAPI (/api/agent/v1) ──▶ LangGraph agent ──▶ Bifrost gateway (:8080)
                                   │                  (Laya routes intent,     │ model calls + MCP tools
                                   ▼                   deep agent works)       ▼
                              Postgres (module-10)                  providers (Groq, Gemini) and MCP server
```

- **Gateway:** Bifrost routes every model call. The default route is Groq (`openai/gpt-oss-120b`), then Gemini (`gemini-3.5-flash-lite`), then a local Qwen model (nothing serves it yet). These names were checked against the providers: `llama-3.3-70b-versatile` and `llama-3.1-8b-instant` are refused for this Groq account, and `gemini-2.5-flash` is no longer offered to new users. The worker agent sends its model calls and tool calls only to this gateway. Inference requires a virtual key and the dashboard requires a login.
- **Database:** Postgres database `module-10`, managed with SQLAlchemy models and Alembic migrations.
- **API:** every route is mounted under `/api/agent/v1`. Routes are deny-by-default: each needs an access guard or must be marked `public=True`.

## Requirements

- Python 3.13 and [uv](https://docs.astral.sh/uv/)
- Node.js and npm
- Docker Desktop
- Postgres on `localhost:5432` with a database named `module-10`

## Setup

### 1. Server

```bash
cd server
uv sync
cp .env.example .env        # then fill in the values (see Configuration)
uv run alembic upgrade head # create the tables
```

### 2. Gateway and MCP server

```bash
cp .env.example .env                                        # POSTGRES_PASSWORD, used by Docker Compose
cp infra/bifrost/.env.example infra/bifrost/.env   # Groq and Gemini keys, admin password, virtual key
cp mcp-server/.env.example mcp-server/.env                  # DATABASE_URL and MCP_AUTH_TOKEN
```

`BIFROST_API_KEY` in `server/.env` must match `VK_MODULE_10` in `infra/bifrost/.env`, and the token in `MCP_REFUND_AUTHORIZATION` there must match `MCP_AUTH_TOKEN` in `mcp-server/.env`.

### 3. Client

```bash
cd client
npm install
```

## Run

The gateway, the MCP server and Redis run as Docker containers on one network, `module-10-net`. The agent API and the client run from your machine. Postgres stays on your machine and the containers reach it through `host.docker.internal`.

| Command (repo root) | Does |
|---|---|
| `npm run start:dev` | the one command: runs the migrations, starts the gateway, MCP server and Redis in Docker and waits until they are healthy, then runs the agent API (http://localhost:8000), the Celery worker, Celery beat and the client (http://localhost:3000) from source. Ctrl+C stops those four; the containers keep running |
| `npm run infra` | only the Docker part of the above (gateway, MCP server, Redis) |
| `npm run infra:redis` | only Redis (`infra/redis/compose.yaml`) |
| `npm run infra:celery` | Celery worker and beat as containers (`infra/celery/compose.yaml`, `full` profile) |
| `npm stop` | stops and removes the containers |
| `npm run logs` | follows the container logs |
| `npm start` | alternative: everything backend in Docker, including the agent API (`full` profile: adds a `migrate` step and the `server` container), then the client |

No compose file under `infra/` or the root `docker-compose.yml` publishes a port: everything is internal to `module-10-net`. `dev.compose.yaml` adds the ports for local work (gateway 8080, Redis 6379 on localhost, API 8000), and every npm script uses both files. Plain `docker compose up` publishes nothing.

The MCP server must be running, because the gateway connects to it to get the tools; it is only reachable inside the Docker network. The `server` container (only with `npm start`) mounts `server/src/module_10/models` read-only, since the Laya model is about 2 GB.

Other scripts: `npm run migrate`, `npm run dev:server`, `npm run dev:worker`, `npm run dev:beat`, `npm run dev:client`. The worker runs with `--pool=solo` because Celery's default pool does not work on Windows. Run only one beat, so do not use `npm run dev:beat` together with the `celery-beat` container. Redis needs `infra/redis/.env`, and the Celery containers `infra/celery/.env` (copy the `.env.example` files).

- The API also has a `Dockerfile` in `server/` and the MCP server one in `mcp-server/`. `server/main.py` re-exports everything from `module_10/api/app.py` and starts uvicorn with the right loop. The `--loop` option is needed on Windows: the Postgres checkpointer cannot run on the default event loop. Startup loads Laya (a few seconds) and opens the Postgres pool; start the MCP server first.
- API docs: http://localhost:8000/api/agent/v1/docs (when uvicorn runs on its default port)
- Health check: `GET /api/agent/v1/health`. It reports `ok` only when the gateway answers and Laya is loaded; otherwise `degraded`.
- `POST /api/agent/v1/chat` runs the agent: body `{message, thread_id?}`; the customer comes from the login cookie `_ras` (see Login below), never from the body. It returns `{thread_id, reply, intent, intent_confidence, skill, tools, status, order_id, ticket_id, amount_inr, usage}`; `status` is one of `answered`, `needs_more_info`, `refund_eligible`, `refund_refused`, `ticket_created`, `declined`, `needs_human`, and `usage` is `{input_tokens, cached_tokens, output_tokens}`. Threads are stored per customer, so a `thread_id` only continues that customer's conversation. 401 without a valid login, 403 for the admin account, 422 for a bad body, 502 if the agent run fails, 504 after `CHAT_TIMEOUT_SECONDS`. Messages in the same thread never run at the same time: a second message waits for the first to finish (up to `THREAD_LOCK_WAIT_SECONDS`, default 30) and gets 409 if the thread is still busy after that; different threads and different customers run in parallel. The lock lives in the API process, so it does not coordinate several API processes.

## Configuration

Settings live in `server/.env` (template: `server/.env.example`):

| Variable | Purpose |
|---|---|
| `BIFROST_URL` | Gateway base URL, default `http://localhost:8080` |
| `BIFROST_MODEL` | Model sent to the gateway as `provider/model` |
| `BIFROST_API_KEY` | Virtual key sent to the gateway |
| `CORS_ORIGINS` | Comma-separated browser origins allowed by CORS |
| `DATABASE_URL` | SQLAlchemy URL, for example `postgresql+psycopg://user:password@localhost:5432/module-10` |

The gateway has its own `infra/bifrost/.env`: Postgres connection, Groq keys (2), Gemini keys (2), the local Qwen key, `BIFROST_ADMIN_USERNAME`, `BIFROST_ADMIN_PASSWORD`, `VK_MODULE_10` and `BIFROST_ENCRYPTION_KEY`. Both `.env` files are git-ignored.

## Server layout

```
server/
├── alembic/ , alembic.ini        migrations
└── src/module_10/
    ├── config.py                 loads .env
    ├── api/                      FastAPI app; one folder per feature
    │   ├── app.py                mounts routes, CORS and security headers
    │   └── health/               route, controller, service, repo, schema
    ├── agent/
    │   ├── graph.py              LangGraph graph (START → orchestrator → intent_router → worker → END)
    │   ├── core/                 state.py (graph state), persistence.py (Postgres checkpointer + store)
    │   ├── system_prompt.py      SYSTEM_PROMPT
    │   ├── config/               intent.config, worker.config, tool_registry.config (TOML)
    │   ├── inference/            Laya wrapper; registry loaded in the app lifespan
    │   ├── nodes/                orchestrator (no model), intent_router (Laya), worker (deep agent: model and tools via the gateway)
    │   └── skills/               policy-faq, order-support, refund-handling, escalation
    ├── db/
    │   ├── base.py, session.py
    │   └── models/               Customer, Policy, Order, Refund
    ├── event_loop.py             selector event loop for uvicorn on Windows
    ├── lib/
    │   ├── route.py              Route / RouteModule wrapper and access-guard check
    │   └── security_headers.py   helmet-style response headers
    ├── scripts/                  download_models.py, model_specs.py
    └── models/                   downloaded ONNX models (git-ignored)
```

### Adding an API feature

Create `api/<feature>/` with `<feature>_route.py`, `_controller.py`, `_service.py`, `_repo.py` and `_schema.py`. Export a `RouteModule` from the route file and add it to `ROUTE_MODULES` in `api/app.py`. The app refuses to start if a route has no access guard and is not marked public.

## Database

One Postgres database (`module-10`), split into schemas:

| Schema | Holds | Created by |
|---|---|---|
| `public` | application tables only | Alembic migrations |
| `graph` | LangGraph checkpointer and store (`checkpoints`, `checkpoint_*`, `store`, ...) | the schema by Alembic, the tables by LangGraph itself at startup |
| `gateway` | Bifrost tables | the schema and the `bifrost` role by Alembic; Bifrost connects as that role whose default schema is `gateway` (role created by an Alembic migration; its password is `BIFROST_DB_PASSWORD` in `server/.env` and `POSTGRES_PASSWORD` in `infra/bifrost/.env`, keep them equal) |

The `bifrost` role has no access to `public` or `graph`.

Application tables: `customers`, `policy`, `orders`, `refunds`, `faq`, `tickets`, `mcp_call_logs`. The first four follow the sample workbook `refund_agent_data.xlsx` (the data was loaded once from it). Values such as eligibility and the days since delivery are not stored; they are derived from the policy and the delivery date.

```bash
uv run alembic upgrade head                              # apply migrations
uv run alembic revision --autogenerate -m "describe it"  # after changing a model
uv run alembic downgrade -1                              # undo the last migration
```

## Models

```bash
uv run python -m module_10.scripts.download_models                        # all
uv run python -m module_10.scripts.download_models --only laya-multilingual
uv run python -m module_10.scripts.download_models --only qwen
```

Files land in `server/src/module_10/models/<name>/` and the download resumes if interrupted. Add models in `scripts/model_specs.py`. Downloads can be slow on a throttled connection (Qwen's weights are about 6 GB).

## Status and known gaps

- The gateway config (routing rules, virtual keys, auth, guardrails) was written from the Bifrost docs and has not been run end to end.
- Bifrost guardrails (PII, secrets, prompt injection) are documented as enterprise-only. The open-source image may ignore them or fail to start with that block; remove `guardrails_config` from `config.json` if so.
- Bifrost does not run models. Nothing serves the local Qwen model yet, so the last fallback has no backend. The Qwen files can still be downloaded with `download_models`, but the app does not use them.
- Worker output is a fixed structure (`WorkerOutput` in `agent/core/output.py`: reply, status, order_id, ticket_id, amount_inr), returned through a structured-output tool so it works on every provider. Groq's native JSON mode was tried and rejected: it fails when combined with tools. The extra tool step costs one more model call per question.
- Context compression: when a thread has more than `compress_after_messages` earlier messages (`[context]` in `worker.config`), the older ones are summarised into the state and removed, keeping only `keep_recent_messages` verbatim. The summary stays in the Postgres checkpoint.
- Prompt caching: the prompt is ordered stable-first (skill, tools, summary, recent messages, new message) so providers can cache the prefix. Groq documents automatic caching for `gpt-oss-120b` but reported 0 cached tokens on this account in every test, so no saving was seen; `usage.cached_tokens` will show it if it starts working. Gemini flash-lite is not listed for implicit caching.
- Groq free tier limit: `openai/gpt-oss-120b` allows 100 requests per day on this account (`on_demand` tier). A question costs 2-3 requests, so about 35-50 questions a day; after that every call falls back to Gemini (slower, 3-6 s). The Groq Dev tier lifts this.
- The intent router sees only the latest message, so a short follow-up ("And what about home items?") can route to an intent with no tools and get a guessed answer. It is not fixed yet.
- Model names must stay identical in four places: `worker.config`, the provider key `models` lists, the virtual key `allowed_models` and the default route, all in `infra/bifrost/config.json` (except the worker). `config.json` sets `"source_of_truth": "config.json"`, so the gateway applies the file on every start; without that setting it keeps what is in its database and ignores later edits. Restart the gateway after changing it (`npm stop`, then `npm run start:dev`).
- Speed (measured): a normal reply takes 1-3 s (routing 0.3 s, about 0.6 s per model call, 0.1-0.2 s per tool call). Groq limits requests per minute per organization, so two keys from the same org do not add capacity; when the limit is hit the gateway falls back to Gemini. Typical times: Groq `gpt-oss-120b` 0.7 s, `gemini-3.5-flash-lite` 2.7 s, `gemini-3.6-flash` 25 s (why it is not the fallback). Occasional Groq stalls of 30+ s with no error were seen once.
- No tool is defined in the agent. The worker discovers its tools from the Bifrost MCP gateway (`/mcp`, with the virtual key) through an MCP adapter, and `tool_registry.config` lists which gateway tools each intent may use; the router puts that list in the state. Start order: MCP server, then the gateway, then the API.
- The worker cannot read or write files: the deep agent's file and sub-agent tools are hidden from the model and refused if called, with a deny-all permission rule and no disk backend. Only the gateway tools of the intent are usable.
- Human approval: tools listed under `[approval]` in `agent/config/tool_registry.config` pause the agent before they run, and the same file says which role decides each one: now `request_refund` = `admin` and `create_ticket` = `user` (the customer who owns the conversation). The chat answer then has `status: "pending_approval"` and `pending_approval` (each call with its `approver`). `GET /api/agent/v1/approvals` has no path and needs a login: the customer id comes from the cookie, so a customer sees their own paused conversations (with `can_decide`) and an admin sees every customer's that need an admin. `POST /approvals` body `{thread_id, decision: "approve"|"reject", message?, customer_id?}` continues the thread, but only for the role set for the tool: a customer may decide only their own tickets (`customer_id` is optional for them), an admin only refunds (`customer_id` required); anyone else gets 403. Approving a refund runs the MCP tool, which re-checks eligibility and inserts a `Processing` refund; rejecting never runs it. The pause is saved by the Postgres checkpointer, so it survives a restart. The `mcp` database role may insert into `mcp_call_logs`, `tickets` and `refunds` only. If one pause holds calls for different roles, nobody can decide it: keep such tools out of the same turn. To protect another tool, add `"<tool>" = "<role>"` to `[approval]`; no code change is needed.
- Intent routing (Laya, zero-shot) scored 68% (81 of 120) on the workbook `Intent_Test` messages, with the intent descriptions in `intent.config` lightly tuned against that same set. Expect some wrong intents; improving the descriptions or adding examples is the lever.
- The client is still the default Next.js starter page.

## Login

- `POST /api/agent/v1/auth/login` body `{username, password}` checks the `users` table and sets the cookie `_ras` (HttpOnly, `Secure`, `SameSite=Lax`, path `/`). The cookie holds one token that wraps the access token (`at`, a signed JWT valid `AUTH_ACCESS_MINUTES`, default 15) and the refresh token (`rt`, random, valid `AUTH_REFRESH_DAYS`, default 7), both encrypted together with AES-256-GCM using a key derived from `AUTH_SECRET`. The database keeps only the SHA-256 of `rt` (`auth_sessions`).
- Every protected route first decrypts `_ras` (`auth/guards.py`). A valid `at` is enough; when it has expired and `rt` is still a live session, a new `at` is issued and the cookie is set again, so the browser never has to do anything. Anything else is 401.
- `POST /auth/refresh` (no body) decrypts `_ras`, swaps its refresh token for a brand-new pair (the old `rt` is deleted at once and can never be used again) and sets a new cookie. It works even when `at` has already expired; it answers 401 and clears the cookie when `rt` is unknown, used already, or expired. Each refresh restarts the `AUTH_REFRESH_DAYS` window.
- `POST /auth/logout` deletes the session row and clears the cookie; `GET /auth/me` returns who is logged in. A logout cuts off the refresh token at once, but an access token already issued keeps working until it expires (at most `AUTH_ACCESS_MINUTES`).
- Roles: `user` (a customer; has a `customer_id`; may use `/chat`) and `admin` (no customer; may use `/approvals`). The first login for every customer is its `customer_id` with password `<customer_id>_123`, and the `admin` password is `ADMIN_PASSWORD`, both set by migrations. These are starter passwords: change them before real use.
- After 5 failed logins for a username or client address, login answers 429 for 15 minutes (in memory, per process).
- There is no static API key any more. Set `AUTH_SECRET` (32+ random characters) and `ADMIN_PASSWORD` (12+) in `server/.env`; `AUTH_COOKIE_SECURE=false` is only for plain-http use outside localhost.
