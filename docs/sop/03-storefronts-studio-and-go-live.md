# SOP 03 — Storefronts, Studio & Go-Live Checklist

## 1. Purpose
Governs storefront creation, routing, WYSIWYG Storefront Studio, SEO, and mandatory Go-Live readiness enforcement.

## 2. Routing & Storefront Resolution
- **Subdomain Mode** (`VITE_STOREFRONT_ROUTING_MODE=subdomain`): `<slug>.localhost:5174/...` or `<slug>.<domain>/...`.
- **Path Mode** (`VITE_STOREFRONT_ROUTING_MODE=path`): `https://<host>/<slug>/...`.
- Navigating between storefront routes (including product detail pages and recommendations) scrolls to the top of the viewport (`ScrollToTop` in `oja-storefront/src/StorefrontApp.tsx`).

## 3. Storefront Studio & SEO
- **WYSIWYG Studio**: Drag-and-drop node tree (`section`, `grid`, `stack`, `container`, `product_grid`, `product_filters`, `newsletter`, etc.) with responsive breakpoints (`desktop`, `tablet`, `mobile`).
- **SEO & Runtime Plan Degradation**: `meta_title`, `meta_description`, `og_image`, `favicon`, dynamic `robots.txt`, and `sitemap.xml` (gated by `custom_seo`). When downgraded below the required plan:
  - Storefront SEO fields remain viewable in **read-only** mode in `EditStorefront.tsx`.
  - Public storefront resolution strips `custom_seo` metadata, `custom_domains` (`domain`), and extra `custom_pages` beyond 1 custom page so live storefronts match the current plan's runtime advantages.

## 4. Go-Live Checklist & Automated Enforcement
New storefronts default to `inactive` (Draft) and cannot be published (`status = 'active'`) until all checklist items pass (`GET /storefronts/{id}/checklist`):
1. **Active Paystack Settlement Subaccount** (**Critical**): `paystack_subaccount_code` must be configured and `active` on Paystack (`GET /subaccount/:code`).
2. **Basic Info**: Valid `name` and `slug`.
3. **Catalog**: At least 1 visible product in `storefront_products`.
4. **Design**: Saved `design_config.pages` layout.

### Degradation Rules for Live Storefronts
- **Critical Failure** (no subaccount or frozen/deactivated subaccount): The storefront is **immediately** set to `inactive` and an urgent email is sent to the tenant's configured alert emails.
- **Non-Critical Failure** (e.g., 0 visible products): Starts a **24-hour grace timer** (`unpublish_scheduled_at`) and sends a warning email. If unresolved when the timer expires, the storefront is automatically set to `inactive` and an expiration email is sent.
