import apiClient from "@/api/client";
import type { TenantSubscription } from "@/types/billing";

export const fetchSubscription = async (): Promise<TenantSubscription> => {
  const { data } = await apiClient.get<TenantSubscription>(
    "/billing/subscription",
  );
  return data;
};
