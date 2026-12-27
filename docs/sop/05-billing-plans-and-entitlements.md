# SOP 05 — Billing, Plans & Entitlements

## 1. Purpose
Explains subscription tiers, entitlement resolution order, paid-plan switch guards, downgrade warnings, and alert email recipients.

## 2. Tiers & Entitlement Precedence
Plans (`free`, `growth`, `enterprise`) define resource quotas (`max_storefronts`, `max_products`, `max_team_members`), `platform_fee_bps`, and admin-editable `entitlement_codes`.
Effective feature access resolves in this order:
1. **Plan `entitlement_codes`** (or `min_plan` fallback if `entitlement_codes` is null).
2. **Per-tenant overrides** (`tenant_feature_overrides`).
3. **Beta rollouts** (`is_beta = TRUE`): requires the tenant's active plan rank `>= beta_plan_code` AND explicit inclusion in `beta_tenant_ids`.
4. **Global kill-switch** (`is_globally_enabled = FALSE`): overrides everything and shows a **"Disabled by Platform Administrator"** notice in `FeatureGate.tsx` (without an upgrade prompt).

## 3. Plan Switching & Downgrade Policy
- **Active Paid Plan Lock**: Tenants on an active/trialing paid plan (`growth` or `enterprise`) cannot switch directly to another plan mid-cycle; they must cancel their current subscription (`POST /billing/cancel`) or wait for the billing period to end.
- **Downgrade Warnings (Non-Blocking)**: `GET /billing/plan-change-check?target_plan=<code >` inspects quota excesses and active feature usage (custom domains, SEO, active coupons, active referrals, mailing list, >1 custom page) and surfaces **warnings** (not hard blocks).
- **Post-Downgrade Behavior (Universal Read-Only & Runtime Matching)**:
  - All mutable plan-gated features (Coupons, Referrals, Channels, Campaigns, Email Studio / Transactional Templates, Mailing List, Custom SEO) become **read-only** in `oja-app` (existing records remain viewable, writes/mutations are disabled and blocked by the backend).
  - Inherently read-only analytics (`commerce_analytics`) remain view-gated since platform events generate those writes, not merchant mutations.
  - All runtime advantages match the active plan immediately upon downgrade: storefront promo code inputs disappear and fail validation, scheduled/dispatched campaigns transition to `failed`, newsletter signups return 403, public channel widgets return empty, transactional order/status emails fall back to ọjà's default template, and public storefronts strip custom SEO, custom domains, and extra custom pages.

## 4. Workspace Alert Emails
- Configured via `GET/PUT /billing/notification-emails` and the **Platform & Feature Alert Emails** card in `BillingPage.tsx`.
- Defaults to the workspace owner's email (`users.is_root = TRUE`) and allows up to **2 extra recipients** (3 total).
- Plan feature changes, beta rollout changes, kill-switches, and storefront checklist alerts are sent to these addresses instead of all team members.
