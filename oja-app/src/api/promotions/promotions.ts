import apiClient from "../client";

export interface Coupon {
  id: string;
  tenant_id: string;
  storefront_id?: string | null;
  code: string;
  name?: string | null;
  description?: string | null;
  discount_type: "percentage" | "fixed";
  discount_value: number;
  currency: string;
  min_order_amount?: number | null;
  max_discount_amount?: number | null;
  max_redemptions?: number | null;
  max_redemptions_per_customer?: number | null;
  redeemed_count: number;
  starts_at?: string | null;
  ends_at?: string | null;
  is_active: boolean;
}

export interface ReferralCode {
  id: string;
  tenant_id: string;
  storefront_id?: string | null;
  code: string;
  owner_customer_id?: string | null;
  owner_email?: string | null;
  reward_type: "percentage" | "fixed";
  reward_value: number;
  referee_discount_type?: string | null;
  referee_discount_value?: number | null;
  max_redemptions?: number | null;
  redeemed_count: number;
  is_active: boolean;
}

export const fetchCoupons = async (storefrontId?: string): Promise<Coupon[]> => {
  const { data } = await apiClient.get<Coupon[]>("/promotions/coupons", {
    params: { storefront_id: storefrontId && storefrontId !== "all" ? storefrontId : undefined },
  });
  return data;
};

export const fetchReferrals = async (storefrontId?: string): Promise<ReferralCode[]> => {
  const { data } = await apiClient.get<ReferralCode[]>("/promotions/referrals", {
    params: { storefront_id: storefrontId && storefrontId !== "all" ? storefrontId : undefined },
  });
  return data;
};

export const createCoupon = async (input: {
  storefront_id?: string;
  code: string;
  name?: string;
  description?: string;
  discount_type: "percentage" | "fixed";
  discount_value: number;
  currency?: string;
  min_order_amount?: number;
  max_discount_amount?: number;
  max_redemptions?: number;
  starts_at?: string;
  ends_at?: string;
  is_active?: boolean;
}): Promise<Coupon> => {
  const { data } = await apiClient.post<Coupon>("/promotions/coupons", input);
  return data;
};

export const toggleCoupon = async (id: string, isActive: boolean): Promise<Coupon> => {
  const { data } = await apiClient.patch<Coupon>(`/promotions/coupons/${id}`, null, {
    params: { is_active: isActive },
  });
  return data;
};

export const createReferral = async (input: {
  storefront_id?: string;
  code: string;
  owner_email?: string;
  reward_type: "percentage" | "fixed";
  reward_value: number;
  referee_discount_type?: "percentage" | "fixed";
  referee_discount_value?: number;
  max_redemptions?: number;
}): Promise<ReferralCode> => {
  const { data } = await apiClient.post<ReferralCode>("/promotions/referrals", input);
  return data;
};
