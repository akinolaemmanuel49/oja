import apiClient from "../client";

export interface CommerceAnalytics {
  summary: {
    paid_orders: number;
    revenue: number;
    customers: number;
    average_order_value: number;
  };
  sales_series: Array<{ date: string; orders: number; revenue: number }>;
  top_products: Array<{
    id: string;
    name: string;
    main_image_url?: string | null;
    units_sold: number;
    revenue: number;
  }>;
  most_viewed: Array<{ product_id: string; views: number }>;
  recent_events: Array<{
    event_type: string;
    product_id?: string | null;
    metadata: Record<string, unknown>;
    created_at: string;
    product_name?: string | null;
  }>;
}

export const fetchCommerceAnalytics = async (params: {
  storefrontId?: string;
  days?: number;
  limit?: number;
}): Promise<CommerceAnalytics> => {
  const { data } = await apiClient.get<CommerceAnalytics>("/analytics/commerce", {
    params: {
      storefront_id: params.storefrontId && params.storefrontId !== "all" ? params.storefrontId : undefined,
      days: params.days ?? 30,
      limit: params.limit ?? 10,
    },
  });
  return data;
};
