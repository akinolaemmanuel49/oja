# Payment Fees & Settlement Plan (admin-driven)

Status: **Planned** — not implemented. Fees are never decided by the store owner.

## Principle

A store owner must never be able to set the platform fee or choose how deductions
are made (they could simply set it to zero). All routing, fees, and waivers are
computed **server-side** from the plan the store is on plus any active platform
**promotions**. The existing per-storefront `paystack_fee_kobo` /
`paystack_bearer` columns were removed for this reason; control moves to the
admin side, which does not exist yet.

## Current state (as of today)

- Storefronts have a Paystack **subaccount** (settlement bank/account, domain).
  Checkout passes `subaccount` so the store settles its own payments.
- No platform fee is charged at checkout today.
- The engine described below replaces the placeholder `percentage_charge = 0.0`
  used when creating subaccounts.

## Future data model

```text
PLANS                          PLATFORM_PROMOS
  id                              id
  code (starter|growth|pro)       code
  name                            title / description
  monthly_fee_kobo                starts_at / ends_at
  billing_interval                status (draft|active|expired)
  status (active|retired)         target_kind (all|plan|storefront)
  fee_config JSONB                target_ids uuid[]
                                  condition JSONB
STOREFRONT_PLANS                            |
  storefront_id (FK)              uses
  plan_id (FK)                     |
  status (trial|active|grace|expired)
  effective_from / effective_to     v
                                     ORDERS
  SNAP_FEE (audit log)               payment_domain (test|live)
    order_id (FK)                    payment_fee_kobo     <- what was applied
    fee_kobo / percentage            bearer
    bearer                           promo_code_snapshot
    applied_by_promo_id
```

### `fee_config` (per plan)

```jsonc
{
  "flat_kobo": 1500,              // fixed platform fee per order
  "percentage": 2.0,              // % of the order that stays with Oja
  "bearer": "subaccount",         // who bears Paystack gateway charges
  "max_fee_kobo": 1000000,        // ceiling on the effective fee
  "min_fee_kobo": 0               // floor (0 allowed)
}
```

### `condition` (per promo — Oja decides deductions)

```jsonc
{
  "kind": "fee_amount" | "transaction_count" | "both",
  "gateway_fee_cap_kobo": 50000,      // e.g. "gateway fees under NGN 500"
  "transaction_cap": 50,              // e.g. "first 50 orders on this plan"
  "period": "monthly"                 // optional counting window
}
```

Promo semantics: when `kind = fee_amount` and the computed Paystack gateway fee
for an order is `<= gateway_fee_cap_kobo`, Oja absorbs the gateway charge
(`bearer` forced to `account`, platform fee waived). With `transaction_count`,
the waiver applies to the first `transaction_cap` orders in `period`. `both`
requires both conditions. A promo can combine a fee waiver with a reduced
(not-zero) platform fee if we want partial absorption.

## Deduction engine (runs at checkout)

1. Resolve the storefront's active `STOREFRONT_PLANS` row.
2. Load plan `fee_config` → baseline fee + bearer.
3. Precedence: active promo matching plan/storefront/all with
   `status = active` and window open.
   - Mutating promos override the baseline (or strengthen it).
4. Compute `flat_kobo + percentage * total`, clamp to `[min, max]`.
5. If promo waives the gateway charge, set `bearer = account` and
   `payment_fee_kobo = 0` (only the gateway fee is absorbed).
6. Pass `transaction_charge` (platform fee) + `bearer` to Paystack initialize,
   same as the removed checkout wiring but using **computed** values.
7. Persist the applied values on the order (`payment_fee_kobo`, `bearer`,
   `promo_code_snapshot`) for audit; record a `SNAP_FEE` row.

## Suggested tiers (NGN — first cut, to iterate on)

| Tier       | Monthly | Platform fee per order            | Gateway bearer | Notes                                   |
| ---------- | ------- | --------------------------------- | -------------- | --------------------------------------- |
| Free       | 0       | 0                                 | subaccount     | Onboarding; capped order volume (TBD)   |
| Starter    | 1,500   | 100 flat                          | subaccount     | Default SME plan                        |
| Growth     | 5,000   | 300 flat                          | subaccount     | + 25 free gateway-fee waivers / month   |
| Pro        | 15,000  | 0 flat + 1.5%                     | account        | Oja bears gateway charges (premium perk) |
| Enterprise | custom  | negotiated                        | negotiated     | Manual pricing, volume discounts        |

These tiers surface two promo patterns in practice:
- Growth → `transaction_count` promo: first 25 orders/month have gateway fees
  paid by Oja (matches "we handle it so you don't have to").
- Starter → optional `fee_amount` promo: gateway fees under NGN 500 absorbed
  during launch.

## What is out of scope until the admin app exists

- Admin UI: manage plans, assign storefronts ↔ plans, author promos, view fee
  audit trail.
- The `payment_domain (test|live)` stamping on orders so the dashboard can
  separate real from sandbox transactions.
- Renaming the storefront-facing Payments tab to clarify it only controls
  settlement (bank details), never fees.