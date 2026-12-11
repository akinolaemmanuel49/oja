import type { QueryFunctionContext } from "@tanstack/react-query";
import apiClient from "../client";
import type { StorefrontOrder } from "@/types/order";

export const fetchTenantOrders = async (
  ctx: QueryFunctionContext<["orders", string, string]>,
): Promise<StorefrontOrder[]> => {
  const [, storefrontId, paymentDomain] = ctx.queryKey;

  const { data } = await apiClient.get<StorefrontOrder[]>("/orders/manage", {
    params: {
      storefront_id: storefrontId === "all" ? undefined : storefrontId,
      payment_domain: paymentDomain === "all" ? undefined : paymentDomain,
    },
  });

  return data;
};