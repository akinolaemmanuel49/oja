import type { StorefrontDesign } from "./storefront.design";

export type StorefrontStatus = "active" | "inactive";

/**
 * Storefront type - represents a storefront
 */
export type Storefront = {
  id: string;
  tenant_id: string;
  name: string;
  slug: string;
  slug_updated_at?: string;
  domain?: string;
  design_config?: StorefrontDesign;
  status: StorefrontStatus;
  meta_title?: string;
  meta_description?: string;
  og_image?: string;
  favicon?: string;
  deleted_at?: string;
  paystack_subaccount_code?: string | null;
  created_at: string;
  updated_at: string;
};
