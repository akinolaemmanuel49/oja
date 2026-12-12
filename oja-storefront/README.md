# oja-storefront — Public Storefront

Public-facing storefront renderer for the Ọjà multi-tenant e-commerce platform.
Dynamically displays each tenant's customized store, theme, and custom pages using
the shared `@oja/storefront-renderer` package configured in Storefront Studio.

## Stack

React + TypeScript + Vite + Tailwind CSS, built on the shared `@oja/ui`, `@oja/data`,
`@oja/motion-design`, and `@oja/storefront-renderer` workspace packages.

## Development

Run from the repository root using the `Makefile` or npm workspaces:

```bash
make dev-storefront   # start public storefront on http://localhost:5174
# or start backend + app + storefront together:
make dev
```

Using npm directly:

```bash
npm run install:all
npm run dev --workspace=oja-storefront
npm run build:storefront
```

## Routing Modes (`VITE_STOREFRONT_ROUTING_MODE`)

Copy [`.env.example`](.env.example) to `.env` to configure storefront URL resolution:

- **`subdomain`** (local default): resolves the storefront slug from the subdomain
  (e.g., `http://janes.localhost:5174/products`)
- **`path`** (production / shared host): resolves the storefront slug from the first
  URL path segment and mounts `BrowserRouter` with that basename
  (e.g., `https://store.example.com/janes/products`)

## Features

- **Shared Storefront Rendering**: Uses `@oja/storefront-renderer` for 1:1 parity
  between Storefront Studio preview and the live public store
- **Dynamic Custom Pages**: Wildcard routing (`/*`) resolves custom pages added in
  Storefront Studio without 404s
- **Mobile-First Catalog**: 2-column mobile product grids, category/type toggles,
  and a tactile pointer-capture price range slider with hover/drag tooltips
- **SEO & Structured Data**: Landing page (`WebSite` + `Organization`), product
  listings (`ItemList`), and per-page meta/OpenGraph/canonical tags
- **Product Detail & Commerce**: Zoomable image gallery with lightbox, variant
  selection, guest cart persistence, customer sign-in, Paystack checkout, and order history
- **Render Static Deployment**: Configured in [`render.yaml`](../render.yaml) with
  `VITE_STOREFRONT_ROUTING_MODE=path` and `/* -> /index.html` SPA rewrite rules

See the root [README](../README.md) for monorepo setup and [docs](../docs/) for
design and database documentation.