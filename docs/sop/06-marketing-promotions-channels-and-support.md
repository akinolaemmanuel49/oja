# SOP 06 — Marketing, Promotions, Channels & Support

## 1. Purpose
Documents coupons, referral codes, analytics, multi-channel campaigns, and support ticketing.

## 2. Coupons & Referral Codes (`/promotions`)
- **How Referrals Currently Work**: Referrals are **code-based at checkout**, not automatic affiliate tracking links. Merchants create a referral code (`POST /promotions/referrals`) tied to an `owner_email` / `owner_customer_id`, reward settings (`reward_type`, `reward_value`), and referee discount (`referee_discount_type`, `referee_discount_value`). Shoppers enter the code in the Cart Drawer (`POST /promotions/validate`), and redemptions are recorded in `referral_redemptions` during checkout.
- **Downgraded / Read-Only Mode**: When `promotions_coupons` or `promotions_referrals` is not enabled on the tenant's plan, the dashboard shows existing records in **read-only** mode, while storefronts hide the code input and reject validation.

## 3. Analytics & Mailing List
- Tracks `product_view`, `add_to_cart`, `purchase`, and `subscribe` events (`analytics_events`), including enriched **Most Viewed Products** (image, name, price/variant range, clickable links) and **Revenue Over Time** charts.
- **Product Recommendations**: Shown on product detail pages **above the global footer**, normalized to even counts (4 on mobile 2-column grids; 4 or 6 on desktop).

## 4. Channels, Email Studio & Support
- **Channels (`ChannelsPage.tsx`)**: Connect Email, WhatsApp, Instagram, and Facebook channels; compose campaigns in the WYSIWYG `EmailCampaignStudio.tsx` with customizable header/footer and transactional order/status email templates.
- **Downgraded / Read-Only Mode**: When `mailing_list` is not enabled on the tenant's plan:
  - `ChannelsPage.tsx` and `MailingListPage.tsx` remain viewable in **read-only** mode with write/dispatch/save controls disabled.
  - Any `scheduled` campaigns automatically transition to `failed` and manual dispatch marks the campaign `failed` without sending.
  - Transactional order/status emails revert to ọjà's default template, public channel widgets return empty, and public newsletter signups (`POST /mailing/subscribe`) are rejected.
- **Support**: Storefront shoppers submit tickets via `SupportWidget.tsx` (`storefront` scope); merchants submit platform tickets via `SupportPage.tsx` (`platform` scope).
