# oja-backend — API Server

FastAPI backend for the Ọjà multi-tenant e-commerce platform. Hand-written SQL
(no ORM) with Postgres Row-Level Security for tenant isolation, Alembic migrations,
and HTTP-only cookie sessions.

## Stack

Python + FastAPI + PostgreSQL (`asyncpg` runtime, `psycopg` migrations), with `uv`
for dependency management.

## Layout

```
src/
  main.py                 # FastAPI app entry point & router registration
  core/                   # config, security, logging, sessions, dependencies, exceptions
  database/               # async engine + session setup
  analytics/              # dashboard analytics
  auth/                   # authentication (HTTP-only cookie sessions)
  carts/                  # storefront guest & customer cart persistence
  customers/              # storefront customer accounts & auth
  groups/                 # user groups + group membership
  orders/                 # storefront & admin order lifecycle + email updates
  payments/               # Paystack checkout initialization, verification & webhooks
  permissions/            # permission grants/revokes + assignment
  products/               # product + variant CRUD
  storefronts/            # storefront CRUD + public renderer endpoints
  storefront_products/    # product placement on storefronts (single & bulk)
  subscriptions/          # SaaS plans, quota enforcement, and Paystack billing
  users/                  # user CRUD + pagination
  middleware/             # request context/IDs, rate limiting, and wildcard CORS
alembic/                  # migrations (schema, RLS + tenant isolation, billing, permissions)
tests/                    # Python unittest suite (test_enterprise_and_billing.py)
scripts/                  # utility scripts
```

## Development

Using the root `Makefile`:

```bash
make install          # sync uv environment (and npm workspaces)
make migrate          # run alembic upgrade head against localhost DB
make dev-backend      # start FastAPI dev server on http://localhost:8000
make test             # compile-check src and run unittest suite
```

Or directly inside `oja-backend/`:

```bash
cd oja-backend
uv sync
uv run alembic upgrade head
uv run fastapi dev src/main.py --host 0.0.0.0 --port 8000
uv run python -m unittest discover -s tests -v
```

API documentation is served at `http://localhost:8000/docs` (Swagger UI).

## Configuration & Deployment Notes

Key environment behaviors in [`src/core/config.py`](src/core/config.py):

- **`DATABASE_URL`**: `postgres://` and `postgresql://` schemes are automatically
  normalized to `postgresql+asyncpg://` for runtime queries (e.g., Supabase pooler URLs).
- **`DATABASE_URL_MIGRATION`**: `postgres://`, `postgresql://`, and `postgresql+asyncpg://`
  are automatically normalized to `postgresql+psycopg://` for Alembic migrations.
- **`ALLOWED_ORIGINS`**: accepts either a JSON array (e.g., `["https://app.example.com"]`),
  a comma-separated list (`https://app.example.com,https://shop.example.com`), or blank for localhost defaults.
- **Render Free Tier**: [`render.yaml`](../render.yaml) runs `.venv/bin/alembic upgrade head && .venv/bin/uvicorn src.main:app --host 0.0.0.0 --port $PORT`
  on start because `preDeployCommand` is not available on Render's free plan.

## Data Model

Multi-tenant with a single isolation root (`tenants`). See
[docs/DATABASE_RELATIONSHIPS.md](../docs/DATABASE_RELATIONSHIPS.md) for the full
entity-relationship map, foreign key constraints, and permission inheritance paths.