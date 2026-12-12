# oja-app — Admin Dashboard

Admin console for the Ọjà multi-tenant e-commerce platform: product & variant management,
user/group/permission administration, subscription billing, and Storefront Studio v2.

## Stack

React + TypeScript + Vite + Tailwind CSS, built on the shared `@oja/ui`,
`@oja/data`, `@oja/motion-design`, and `@oja/storefront-renderer` workspace packages.

## Development

Run from the repository root using the `Makefile` or npm workspaces:

```bash
make install          # install all npm workspaces + backend deps
make dev-app          # start admin dashboard on http://localhost:5173
# or start backend + app + storefront together:
make dev
```

Using npm directly:

```bash
npm run install:all
npm run dev --workspace=oja-app
npm run build:app
```

## Features

- **Storefront Studio v2**: WYSIWYG drag-and-drop canvas backed by `@oja/storefront-renderer`,
  slim `48px` left icon rail + collapsible drawer, contextual auto-opening right inspector
  with navigation breadcrumbs, dynamic custom pages, and a Template Marketplace (Coming Soon)
- **Catalog & Storefront Assignment**: Product CRUD with simple/variable variants, SKUs,
  inventory tracking, and multi-product bulk assignment (with Select All and search) to storefronts
- **Billing & Subscriptions**: Tiered plans, usage quota tracking, and Paystack subscription checkout
- **Orders & Permissions**: Storefront order management with email notifications, plus user/group/permission RBAC
- **Navigation**: Command palette (`Ctrl+K` / `Cmd+K`) for quick navigation and actions
- **Preview & Isolation**: True-modal storefront preview with standalone new-tab mode and full tenant data isolation

See the root [README](../README.md) for architecture overview,
[oja-backend/README.md](../oja-backend/README.md) for API setup, and [docs](../docs/)
for design and database documentation.