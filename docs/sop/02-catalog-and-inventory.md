# SOP 02 — Catalog & Inventory

## 1. Purpose
Covers product creation, simple vs. variable SKUs, inventory tracking, and media uploads.

## 2. Product Types
- **Simple Products**: Single SKU, `base_price`, `stock_quantity`, `re_order_level`, and `main_image_url`.
- **Variable Products**: Defined with `variant_options` (e.g., Size, Color) generating rows in `product_variants`, each with its own `sku`, `price`, `stock_quantity`, and optional `main_image_url`.

## 3. Media Uploads
All image uploaders across `oja-app` (product forms, Storefront settings, Storefront Studio inspector, and Email Campaign Studio) support:
1. Direct URL entry.
2. Local file upload to Cloudinary (`uploadImageToCloudinary`).
3. **Google Drive Picker** (`oja-app/src/lib/googleDrivePicker.ts`) when `VITE_GOOGLE_DRIVE_ENABLED` is enabled and Google OAuth/API keys are configured.

## 4. Storefront Assignment & Stock Enforcement
- Merchants assign products (individually or in bulk) to storefronts via `storefront_products` with `is_visible` and `display_order`.
- Checkout locks cart items (`FOR UPDATE`) and verifies `stock_available >= quantity`; payment verification decrements `products.stock_quantity` or `product_variants.stock_quantity` atomically once per paid order.
- Removing or hiding the last visible product on an active storefront triggers the Storefront Go-Live checklist reconciliation (starting a 24-hour grace timer).
