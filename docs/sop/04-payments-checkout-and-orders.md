# SOP 04 — Payments, Checkout & Orders

## 1. Purpose
Documents Paystack subaccount settlements, pre-checkout fee calculation, order creation, shopper tracking, and transactional emails.

## 2. Dedicated Paystack Subaccounts
- Available on **all plans including Starter (Free)**.
- Every storefront configures its own settlement bank and account number (`PUT /storefronts/{id}/payments`), creating/updating a Paystack subaccount (`paystack_subaccount_code`).
- `check_paystack_subaccount_active` verifies `active` status via Paystack's `GET /subaccount/:code` API.

## 3. Checkout & Pre-Checkout Fee Alignment
- Both `oja-backend/src/payments/fees.py` (`calculate_paystack_fee_ngn`) and `oja-storefront/src/shop/fees.ts` (`calculatePaystackFeeNGN`) compute Paystack's exact local NGN processing fee (`1.5% + ₦100`, with `₦100` waived below `₦2,500`, capped at `₦2,000`, grossed up when passed to the customer).
- `GET /orders/fee-estimate?amount=<net>` exposes the backend quote.
- `CartDrawer.tsx` shows `Subtotal`, `Discount` (if any), `Payment processing fee`, and `Total to pay`, matching the exact amount (in kobo) initialized with Paystack.

## 4. Orders & Cross-Store Shopper Accounts
- **Guest & Signed-In Checkout**: Orders link to `platform_customers` by `platform_customer_id` or `lower(customer_email)`.
- Signed-in ọjà shoppers can toggle between **"This store"** and **"All ọjà stores"** in `OrdersDialog.tsx`.
- **Transactional Emails**: `send_order_confirmation_email` and `send_order_status_email` render branded HTML. When the tenant has `mailing_list` enabled, emails inherit the storefront's Email Studio header/footer/theme and per-storefront `transactional_json` layout; when downgraded, order and status emails automatically fall back to ọjà's default branded email template (`template_row=None`).
