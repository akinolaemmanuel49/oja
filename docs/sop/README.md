# ọjà Standard Operating Procedures (SOPs)

This directory contains the operational and technical Standard Operating Procedures for every feature currently available across **ọjà** (`oja-backend`, `oja-app`, `oja-storefront`, and `oja-admin`).

> **Maintenance Rule:** Whenever any feature's behavior, API contract, entitlement rule, or UI workflow changes, the corresponding SOP document in `docs/sop/` **must** be updated in the same change set.

## Index

| SOP | Domain | Scope |
|---|---|---|
| [01 — Auth, Tenants & RBAC](./01-auth-tenants-and-rbac.md) | Identity & Access | Tenant onboarding, JWT/cookie sessions, password resets, role-based permissions, team limits |
| [02 — Catalog & Inventory](./02-catalog-and-inventory.md) | Products | Simple & variable products, variant matrix, stock decrements, Cloudinary & Google Drive uploads |
| [03 — Storefronts, Studio & Go-Live](./03-storefronts-studio-and-go-live.md) | Storefront Builder | Dynamic routing, WYSIWYG Studio, SEO, Go-Live checklist, 24h grace timer & critical takedown |
| [04 — Payments, Checkout & Orders](./04-payments-checkout-and-orders.md) | Commerce | Dedicated Paystack subaccounts, pre-checkout NGN fee alignment, guest/ọjà shopper orders, transactional emails |
| [05 — Billing, Plans & Entitlements](./05-billing-plans-and-entitlements.md) | SaaS Billing | Starter/Growth/Enterprise tiers, paid-plan switch guard, downgrade warnings, read-only degradation, alert emails |
| [06 — Marketing, Promotions, Channels & Support](./06-marketing-promotions-channels-and-support.md) | Growth & Comms | Coupons, referral codes, analytics, WYSIWYG Email Studio, social/WhatsApp channels, customer & platform support |
| [07 — Platform Admin Portal](./07-platform-admin-portal.md) | Internal Ops | `oja-admin` auth, global kill-switches, plan feature editing, beta rollouts, tenant overrides, cross-store order audit |
