import type { QueryFunctionContext } from "@tanstack/react-query";
import apiClient from "../client";
import type { PaystackBank } from "@/types/payments";

export const fetchPaystackBanks = async (
  ctx: QueryFunctionContext<["paystack-banks", string]>,
): Promise<PaystackBank[]> => {
  const [, storefrontId] = ctx.queryKey;

  const { data } = await apiClient.get<PaystackBank[]>(
    `/storefronts/${storefrontId}/payments/banks`,
  );

  return data;
};