import type { QueryFunctionContext } from "@tanstack/react-query";
import apiClient from "../client";
import type { StorefrontPaymentConfig } from "@/types/payments";

export const fetchStorefrontPayments = async (
  ctx: QueryFunctionContext<["storefront-payments", string]>,
): Promise<StorefrontPaymentConfig> => {
  const [, storefrontId] = ctx.queryKey;

  const { data } = await apiClient.get<StorefrontPaymentConfig>(
    `/storefronts/${storefrontId}/payments`,
  );

  return data;
};