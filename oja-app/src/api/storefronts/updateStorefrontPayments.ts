import apiClient from "../client";
import type { StorefrontPaymentConfig } from "@/types/payments";
import type { StorefrontPaymentsRequest } from "@/requests/payments";

export const updateStorefrontPayments = async (
  storefrontId: string,
  payload: StorefrontPaymentsRequest,
): Promise<StorefrontPaymentConfig> => {
  const { data } = await apiClient.put<StorefrontPaymentConfig>(
    `/storefronts/${storefrontId}/payments`,
    payload,
  );

  return data;
};