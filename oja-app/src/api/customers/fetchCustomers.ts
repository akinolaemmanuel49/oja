import type { QueryFunctionContext } from "@tanstack/react-query";
import apiClient from "../client";
import type { CustomersResponse } from "@/types/customer";

export const fetchCustomers = async (
  ctx: QueryFunctionContext<["customers", string, string, number]>,
): Promise<CustomersResponse> => {
  const [, storefrontId, search, page] = ctx.queryKey;

  const { data } = await apiClient.get<CustomersResponse>("/customers/manage", {
    params: {
      storefront_id: storefrontId === "all" ? undefined : storefrontId,
      search,
      page,
      page_size: 25,
    },
  });

  return data;
};