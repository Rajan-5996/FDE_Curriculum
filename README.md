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
                                   │                                          │ routing + fallbacks
                                   ▼                                          ▼
                              Postgres (module-10)                  Groq → Gemini → local Qwen
```

- **Gateway:** Bifrost routes every model call. The default route is Groq (`llama-3.3-70b-versatile`), then Gemini (`gemini-2.5-flash`), then a local Qwen model. Inference requires a virtual key and the dashboard requires a login.
- **Database:** Postgres database `module-10`, managed with SQLAlchemy models and Alembic migrations.
- **API:** every route is mounted under `/api/agent/v1`. Routes are deny-by-default: each needs an access guard or must be marked `public=True`.

## Requirements

- Python 3.13 and [uv](https://docs.astral.sh/uv/)
- Node.js and npm
- Docker Desktop (for the gateway)
- Postgres on `localhost:5432` with a database named `module-10`

## Setup

### 1. Server

```bash
cd server
uv sync
cp .env.example .env        # then fill in the values (see Configuration)
uv run alembic upgrade head # create the tables
```

### 2. Gateway

```bash
cd server/infra/bifrost
cp .env.example .env        # add your Groq and Gemini keys, admin password, virtual key
docker compose up -d        # dashboard and API at http://localhost:8080
```

`BIFROST_API_KEY` in `server/.env` must match `VK_MODULE_10` in `server/infra/bifrost/.env`.

### 3. Client

```bash
cd client
npm install
```

## Run

| What | Command | Where |
|---|---|---|
| API | `uv run uvicorn module_10.api.app:app --reload --no-server-header` | `server/` |
| Agent (CLI) | `uv run python -m module_10.agent.graph "your question"` | `server/` |
| Client | `npm run dev` | `client/` |

- API docs: http://localhost:8000/api/agent/v1/docs (when uvicorn runs on its default port)
- Health check: `GET /api/agent/v1/health`. It reports `ok` or `degraded` depending on whether the gateway answers.

## Configuration

Settings live in `server/.env` (template: `server/.env.example`):

| Variable | Purpose |
|---|---|
| `BIFROST_URL` | Gateway base URL, default `http://localhost:8080` |
| `BIFROST_MODEL` | Model sent to the gateway as `provider/model` |
| `BIFROST_API_KEY` | Virtual key sent to the gateway |
| `CORS_ORIGINS` | Comma-separated browser origins allowed by CORS |
| `DATABASE_URL` | SQLAlchemy URL, for example `postgresql+psycopg://user:password@localhost:5432/module-10` |

The gateway has its own `server/infra/bifrost/.env`: Postgres connection, Groq keys (2), Gemini keys (2), the local Qwen key, `BIFROST_ADMIN_USERNAME`, `BIFROST_ADMIN_PASSWORD`, `VK_MODULE_10` and `BIFROST_ENCRYPTION_KEY`. Both `.env` files are git-ignored.

## Server layout

```
server/
├── alembic/ , alembic.ini        migrations
├── infra/bifrost/                gateway: docker-compose.yml and config.json
└── src/module_10/
    ├── config.py                 loads .env
    ├── api/                      FastAPI app; one folder per feature
    │   ├── app.py                mounts routes, CORS and security headers
    │   └── health/               route, controller, service, repo, schema
    ├── agent/
    │   ├── graph.py              LangGraph graph (START → chat → END)
    │   ├── system_prompt.py      SYSTEM_PROMPT
    │   ├── nodes/                graph nodes
    │   ├── tools/                agent tools
    │   └── skills/               policy-faq, order-support, refund-handling, escalation
    ├── db/
    │   ├── base.py, session.py
    │   └── models/               Customer, Policy, Order, Refund
    ├── lib/
    │   ├── route.py              Route / RouteModule wrapper and access-guard check
    │   └── security_headers.py   helmet-style response headers
    ├── scripts/                  download_models.py, model_specs.py
    └── models/                   downloaded ONNX models (git-ignored)
```

### Adding an API feature

Create `api/<feature>/` with `<feature>_route.py`, `_controller.py`, `_service.py`, `_repo.py` and `_schema.py`. Export a `RouteModule` from the route file and add it to `ROUTE_MODULES` in `api/app.py`. The app refuses to start if a route has no access guard and is not marked public.

## Database

Tables: `customers`, `policy`, `orders`, `refunds`. They follow the sample workbook `refund_agent_data.xlsx` (the data was loaded once from it). Values such as eligibility and the days since delivery are not stored; they are derived from the policy and the delivery date.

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
- Bifrost does not run models. Nothing serves the local Qwen model yet, so the last fallback has no backend.
- The tools the skills call now live in `mcp-server/`, but the agent graph does not connect to it yet. The graph currently has a single chat node.
- The client is still the default Next.js starter page.
