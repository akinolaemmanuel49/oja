# SOP 07 — Platform Admin Portal (`oja-admin`)

## 1. Purpose
Defines internal platform operations available in `oja-admin` (port `5175`) backed by `/admin/*` endpoints.

## 2. Authentication
- Uses `platform_admins` table and HTTP-only admin session cookies (`/admin/auth/login`, `/admin/auth/me`, `/admin/auth/logout`).
- Seeded initial admin: `biteatertest@gmail.com` (see migration `c9d0e1f2a3b4`).

## 3. Operational Controls
1. **Overview**: Live metrics for total/suspended tenants, active/total storefronts, paid GMV, `platform_customers`, and open platform tickets.
2. **Global Feature Kill-Switches & Beta Rollouts (`/admin/features/{code}`)**:
   - Toggle `is_globally_enabled` platform-wide (sends branded status emails to each tenant's configured alert emails).
   - Enable **Beta Rollouts** (`is_beta = TRUE`): requires selecting a qualifying `beta_plan_code` (`free`, `growth`, `enterprise`) and filters eligible workspaces strictly to tenants on that plan or higher.
3. **Subscription Plans (`/admin/plans/{code}`)**:
   - Edit display name, monthly/yearly NGN pricing, resource quotas, platform fee bps, active toggle, and **`entitlement_codes`** (checkboxes per feature). Adding or removing features automatically emails affected active tenants' alert emails.
4. **Tenants & Storefronts**: Suspend/unsuspend tenants, override plan/status, grant/revoke per-tenant feature overrides, or update storefront status.
5. **Cross-Store Orders & Platform Support**: Inspect all shopper and guest orders across all storefronts and reply to merchant-to-platform support tickets.
