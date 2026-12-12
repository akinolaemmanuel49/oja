# Ọjà – Multi-Tenant E-Commerce Platform

Ọjà (Yorùbá for "market" or "marketplace") is a full-stack personal portfolio project demonstrating multi-tenant e-commerce architecture. It supports multiple independent tenants with complete data isolation, a custom visual storefront designer, secure HTTP-only cookie sessions, group-based permissions, and tenant-scoped product management.

The project is a single monorepo containing two frontend applications (built with Vite + React + TypeScript), a FastAPI backend, and shared packages.

## ✨ Key Features

- **Payments & Checkout**  
  Paystack integration (test mode) — cart persistence, checkout initialization, payment verification after callback, webhook handling, and automatic return to the originating storefront.

- **Subscriptions & Tier Quotas**  
  Multi-tier SaaS plans (`Free`, `Growth`, `Scale`) with monthly/annual Paystack billing, live usage metrics, and backend quota enforcement across products, storefronts, and team members.

- **Storefront Commerce**  
  Customer sign-in, guest cart with persistence, variant selection, checkout, and customer-facing order history.

- **Order Management**  
  Per-storefront orders section in the dashboard: list with status filter, detail with line items, status updates with optional notes — customers are notified by email on status changes.

- **Storefront SEO**  
  Per-storefront meta title, description, social preview image, and favicon editable from the dashboard and applied on the public store.

- **Multi-Tenancy**  
  Tenant isolation with Postgres Row-Level Security (RLS) and separate data scopes for users, products, orders, and storefront configurations.

- **Storefront Studio v2 (Visual Designer)**  
  WYSIWYG canvas inside the admin dashboard powered by `@oja/storefront-renderer`:
  - Drag-and-drop block and section reordering with live breakpoint preview
  - Slim `48px` left icon rail + collapsible drawer (`Pages`, `Blocks`, `Theme`, `Marketplace` placeholder)
  - Contextual auto-opening right inspector with navigation breadcrumbs and viewport-aware controls
  - Dynamic custom pages rendered at any slug on the live storefront (no 404s on user-defined routes)

- **Dual Storefront Routing**  
  Configurable via `VITE_STOREFRONT_ROUTING_MODE`:
  - `subdomain` — local multi-tenant subdomains (e.g., `http://janes.localhost:5174/products`)
  - `path` — path-prefixed routing for shared hosts without wildcard domains (e.g., `https://store.example.com/janes/products`)

- **Mobile-First Storefront UX**  
  Responsive 2-column mobile product grids, tactile pointer-capture price range slider with hover/drag tooltips, and viewport-aware dropdowns/selects.

- **Secure Authentication & Permissions**  
  HTTP-only cookie sessions with automatic expiration and revocation on logout, plus group/role-based access control.

- **Product Management**  
  Simple and variable products with variants, SKUs, inventory tracking, bulk operations, and multi-product bulk assignment (with Select All and filtering) to storefronts.

- **Enterprise Backend Architecture**  
  FastAPI with hand-written SQL queries (no ORM abstraction), structured JSON/text logging, request ID correlation (`RequestContextMiddleware`), in-memory rate limiting (`RateLimitMiddleware`), and wildcard CORS support.

- **Frontend**  
  Two separate Vite + React + TypeScript apps sharing `@oja/ui`, `@oja/data`, `@oja/motion-design`, and `@oja/storefront-renderer`:
  - **Admin (`oja-app`)** — SaaS dashboard for catalog management, bulk storefront assignment, user/group handling, storefront SEO, orders, billing/subscriptions, command palette (`Ctrl+K`/`Cmd+K`), and Storefront Studio
  - **Storefront (`oja-storefront`)** — Public-facing renderer that dynamically displays each tenant's customized store and custom pages

**Not implemented (yet):** email verification, template marketplace publishing/downloads, custom domain mapping, full tenant settings UI.

## 🏗️ Tech Stack

- **Frontend**: TypeScript, React, Vite, Tailwind CSS, Lucide Icons
- **Backend**: Python, FastAPI, PostgreSQL
- **Database**: Hand-written SQL queries + Alembic migrations
- **Auth**: HTTP-only cookies + session revocation + tenant resolution middleware

## 📂 Source Code

All code and project structure:  
https://github.com/akinolaemmanuel49/oja

### Monorepo Layout

```
oja/
  oja-app/                  # Admin dashboard (React + Vite + TypeScript)
  oja-storefront/           # Public storefront app (React + Vite + TypeScript)
  oja-backend/              # API server (Python + FastAPI + PostgreSQL)
  packages/
    ui/                     # Shared component library (@oja/ui)
    data/                   # Shared data utilities (@oja/data)
    motion-design/          # Shared animation utilities (@oja/motion-design)
    storefront-renderer/    # Shared WYSIWYG layout & section renderer (@oja/storefront-renderer)
  docs/                     # Design guide, database relationship map, payment plan
  Makefile                  # Unified dev, migration, lint, build, and test commands
  render.yaml               # Render Blueprint (backend web service + 2 static sites)
  docker-compose.yml        # Optional local Compose definition for db, api, app, storefront
```

## 🛠️ Local Development (Makefile)

The root [Makefile](Makefile) provides unified commands across Node workspaces and the Python backend (`uv`):

```bash
make install          # Install all npm workspaces and backend Python dependencies
make migrate          # Apply Alembic migrations (rewrites Docker @db: host to @localhost: locally)
make dev              # Start backend (8000), admin app (5173), and storefront (5174) concurrently
```

Individual & verification targets:

```bash
make dev-backend      # Start FastAPI dev server on port 8000
make dev-app          # Start admin dashboard on port 5173
make dev-storefront   # Start public storefront on port 5174
make lint             # Run ESLint across oja-app and oja-storefront
make build            # Typecheck (tsc -b) and build both frontend apps
make test             # Run backend compile check + Python unit tests
make check            # Run full lint + build + test verification
```

> **Note:** On `make dev-backend` and `make migrate`, any `@db:` host in `DATABASE_URL` or `DATABASE_URL_MIGRATION` is automatically rewritten to `@localhost:` so you can run against a local Postgres container without editing `.env`.

## 🚀 Deployment (Render + Supabase)

[render.yaml](render.yaml) defines a free-tier Render Blueprint backed by an external PostgreSQL database (such as Supabase):

1. **Services defined in `render.yaml`**:
   - `oja-backend` (`runtime: python`, `plan: free`, `rootDir: oja-backend`) — runs `.venv/bin/alembic upgrade head && .venv/bin/uvicorn src.main:app --host 0.0.0.0 --port $PORT` on startup (since `preDeployCommand` is not available on Render's free tier).
   - `oja-app` (`runtime: static`) — builds with `rm -rf node_modules package-lock.json && npm install && npm run build:app` (avoids host/Linux optional Rollup native dependency mismatches) and rewrites `/*` to `/index.html`.
   - `oja-storefront` (`runtime: static`) — defaults `VITE_STOREFRONT_ROUTING_MODE=path` for shared `.onrender.com` domains and rewrites `/*` to `/index.html`.
2. **Database (Supabase)**:
   - Set `DATABASE_URL` to your Supabase connection pooler string (auto-normalized to `postgresql+asyncpg://`).
   - Set `DATABASE_URL_MIGRATION` to your direct/session connection string for Alembic (auto-normalized to `postgresql+psycopg://`).
3. **CORS**:
   - Set `ALLOWED_ORIGINS` as either a comma-separated list or a JSON array of your deployed `oja-app` and `oja-storefront` URLs.

## 📚 Documentation

- [Admin App Guide](oja-app/README.md) — dashboard, Storefront Studio v2, and dev workflow
- [Storefront App Guide](oja-storefront/README.md) — routing modes, custom pages, and responsive UI
- [Backend API Guide](oja-backend/README.md) — module layout, configuration, migrations, and tests
- [Design Guide](docs/DESIGN_GUIDE.md) — design tokens, motion system, animation primitives
- [Database Relationships](docs/DATABASE_RELATIONSHIPS.md) — schema map, FK constraints, permission inheritance
- [Payment & Settlement Plan](docs/PAYMENT_AND_SETTLEMENT_PLAN.md) — Paystack checkout and settlement architecture
- [Roadmap](ROADMAP.md) — merged commit history and current status

## 📸 Screenshots

### Landing Page

![Landing Page](docs/images/oja-landing.png)

### Admin Dashboard

![Admin Dashboard](docs/images/oja-admin-dashboard.png)

### Admin Visual Designer

![Admin Visual Designer](docs/images/oja-admin-visual-designer.png)

### Live Storefront

![Live Storefront](docs/images/oja-storefront-home.png)

## 🔮 Future Ideas

- Email verification
- Full tenant settings UI (store details, branding, gateway configuration, notifications)
- Custom domain mapping
- Tenant analytics

## 📄 License

MIT License — feel free to use as inspiration or reference for your own learning/projects!

Built with ❤️ by Abiodun  
Lagos, NG  
February 2026

Star ⭐ if you find this interesting!
