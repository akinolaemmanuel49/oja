import apiClient from "@/api/client";
import type {
  BillingInterval,
  SubscriptionCheckoutResponse,
} from "@/types/billing";

export const checkoutSubscription = async (payload: {
  plan_code: string;
  billing_interval: BillingInterval;
}): Promise<SubscriptionCheckoutResponse> => {
  const { data } = await apiClient.post<SubscriptionCheckoutResponse>(
    "/billing/checkout",
    payload,
  );
  return data;
};
