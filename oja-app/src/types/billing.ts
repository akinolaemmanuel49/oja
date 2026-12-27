export type BillingInterval = "monthly" | "yearly";

export type QuotaResource = "storefronts" | "products" | "team_members";

export type FeatureCode =
  | "custom_seo"
  | "promotions_coupons"
  | "promotions_referrals"
  | "commerce_analytics"
  | "mailing_list"
  | "custom_pages"
  | "paystack_subaccounts"
  | "custom_domains";

export type FeatureMeta = {
  code: FeatureCode | string;
  label: string;
  description: string;
  min_plan: "free" | "growth" | "enterprise" | string;
  category: string;
};

export type PlanTier = {
  code: "free" | "growth" | "enterprise" | string;
  name: string;
  description?: string | null;
  price_monthly_kobo: number;
  price_yearly_kobo: number;
  currency: string;
  max_storefronts: number;
  max_products: number;
  max_team_members: number;
  platform_fee_bps: number;
  features: string[];
  entitlements?: Record<string, boolean>;
  is_active: boolean;
};

export type UsageMetric = {
  used: number;
  limit: number;
  unlimited: boolean;
};

export type TenantSubscription = {
  id: string;
  tenant_id: string;
  plan_code: string;
  plan_name: string;
  status: "active" | "trialing" | "past_due" | "canceled" | string;
  billing_interval: BillingInterval;
  current_period_start?: string | null;
  current_period_end?: string | null;
  cancel_at_period_end: boolean;
  platform_fee_bps: number;
  entitlements?: Record<string, boolean>;
  globally_disabled_features?: string[];
  feature_catalog?: FeatureMeta[];
  plan: PlanTier;
  usage: {
    storefronts: UsageMetric;
    products: UsageMetric;
    team_members: UsageMetric;
  };
};

export type SubscriptionCheckoutResponse = {
  plan_code: string;
  billing_interval: BillingInterval;
  reference: string;
  authorization_url?: string | null;
  dev_auto_activated: boolean;
  message: string;
};
