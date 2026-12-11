import apiClient from "@/api/client";
import type { BillingInterval, TenantSubscription } from "@/types/billing";

export const verifySubscription = async (payload: {
  reference: string;
  plan_code?: string;
  billing_interval?: BillingInterval;
}): Promise<TenantSubscription> => {
  const { data } = await apiClient.post<TenantSubscription>(
    "/billing/verify",
    payload,
  );
  return data;
};
