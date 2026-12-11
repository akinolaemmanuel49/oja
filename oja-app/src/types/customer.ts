export type PaymentDomain = "test" | "live";

export type CustomerManage = {
  id: string;
  email: string;
  first_name?: string | null;
  last_name?: string | null;
  phone?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  storefront_id: string;
  storefront_name: string;
  storefront_slug: string;
  order_count: number;
  total_spent: number;
  last_order_at?: string | null;
};

export type CustomersResponse = {
  data: CustomerManage[];
  total: number;
  page: number;
  page_size: number;
};