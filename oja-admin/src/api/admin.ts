import adminClient from "./adminClient";

export interface PlatformAdmin {
  id: string;
  email: string;
  full_name: string;
  role: string;
  is_active: boolean;
  last_login_at?: string | null;
}

export interface AdminOverview {
  total_tenants: number;
  suspended_tenants: number;
  active_storefronts: number;
  total_storefronts: number;
  total_orders: number;
  paid_gmv: number;
  platform_customers: number;
  open_platform_tickets: number;
}

export interface AdminFeatureFlag {
  code: string;
  label: string;
  description: string;
  min_plan: string;
  category: string;
  is_globally_enabled: boolean;
  is_beta: boolean;
  beta_plan_code?: string | null;
  beta_tenant_ids: string[];
}

export interface AdminPlan {
  code: string;
  name: string;
  description?: string | null;
  price_monthly_kobo: number;
  price_yearly_kobo: number;
  currency: string;
  max_storefronts: number;
  max_products: number;
  max_team_members: number;
  platform_fee_bps: number;
  features: string[];
  entitlement_codes: string[];
  is_active: boolean;
}

export interface AdminTenant {
  id: string;
  name: string;
  is_suspended: boolean;
  plan_code: string;
  plan_name: string;
  subscription_status: string;
  storefronts_count: number;
  products_count: number;
  team_members_count: number;
  feature_overrides: Record<string, boolean>;
  created_at: string;
}

export interface AdminStorefront {
  id: string;
  tenant_id: string;
  tenant_name: string;
  name: string;
  slug: string;
  domain?: string | null;
  status: string;
  orders_count: number;
  created_at: string;
}

export interface AdminCustomerSummary {
  email: string;
  platform_customer_id?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  phone?: string | null;
  has_oja_account: boolean;
  orders_count: number;
  total_spent: number;
  storefronts_count: number;
  last_order_at?: string | null;
}

export interface AdminCustomerOrder {
  id: string;
  order_number: string;
  storefront_id: string;
  storefront_name: string;
  storefront_slug: string;
  tenant_name: string;
  status: string;
  total: number;
  currency: string;
  customer_email?: string | null;
  customer_name?: string | null;
  is_guest_order: boolean;
  created_at: string;
  items: {
    id: string;
    product_name: string;
    variant_label?: string | null;
    unit_price: number;
    quantity: number;
    subtotal: number;
  }[];
}

export interface AdminPlatformTicket {
  id: string;
  tenant_id: string;
  tenant_name?: string | null;
  ticket_number: string;
  customer_email: string;
  customer_name?: string | null;
  category: string;
  subject: string;
  status: "open" | "in_progress" | "resolved" | "closed";
  message_count: number;
  last_message?: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminPlatformTicketDetail extends AdminPlatformTicket {
  messages: {
    id: string;
    ticket_id: string;
    sender_type: string;
    sender_name?: string | null;
    body: string;
    created_at: string;
  }[];
}

export async function adminLogin(email: string, password: string): Promise<PlatformAdmin> {
  const { data } = await adminClient.post<PlatformAdmin>("/admin/auth/login", {
    email,
    password,
  });
  return data;
}

export async function adminLogout(): Promise<void> {
  await adminClient.post("/admin/auth/logout");
}

export async function fetchAdminMe(): Promise<PlatformAdmin> {
  const { data } = await adminClient.get<PlatformAdmin>("/admin/auth/me");
  return data;
}

export async function fetchAdminOverview(): Promise<AdminOverview> {
  const { data } = await adminClient.get<AdminOverview>("/admin/overview");
  return data;
}

export async function fetchAdminFeatures(): Promise<AdminFeatureFlag[]> {
  const { data } = await adminClient.get<AdminFeatureFlag[]>("/admin/features");
  return data;
}

export async function updateAdminFeature(
  featureCode: string,
  payload: {
    is_globally_enabled?: boolean;
    is_beta?: boolean;
    beta_plan_code?: "free" | "growth" | "enterprise" | null;
    beta_tenant_ids?: string[];
  },
): Promise<AdminFeatureFlag> {
  const { data } = await adminClient.put<AdminFeatureFlag>(
    `/admin/features/${featureCode}`,
    payload,
  );
  return data;
}

export async function fetchAdminPlans(): Promise<AdminPlan[]> {
  const { data } = await adminClient.get<AdminPlan[]>("/admin/plans");
  return data;
}

export async function updateAdminPlan(
  planCode: string,
  payload: Partial<AdminPlan>,
): Promise<AdminPlan> {
  const { data } = await adminClient.put<AdminPlan>(
    `/admin/plans/${planCode}`,
    payload,
  );
  return data;
}

export async function fetchAdminTenants(params: {
  search?: string;
  page?: number;
  page_size?: number;
}): Promise<{ items: AdminTenant[]; total: number; page: number; page_size: number }> {
  const { data } = await adminClient.get("/admin/tenants", { params });
  return data;
}

export async function updateAdminTenant(
  tenantId: string,
  payload: {
    is_suspended?: boolean;
    plan_code?: string;
    subscription_status?: string;
    feature_overrides?: Record<string, boolean | null>;
  },
): Promise<AdminTenant> {
  const { data } = await adminClient.patch<AdminTenant>(
    `/admin/tenants/${tenantId}`,
    payload,
  );
  return data;
}

export async function fetchAdminStorefronts(params: {
  search?: string;
  page?: number;
  page_size?: number;
}): Promise<{ items: AdminStorefront[]; total: number; page: number; page_size: number }> {
  const { data } = await adminClient.get("/admin/storefronts", { params });
  return data;
}

export async function updateAdminStorefront(
  storefrontId: string,
  status: "active" | "inactive" | "pending",
): Promise<AdminStorefront> {
  const { data } = await adminClient.patch<AdminStorefront>(
    `/admin/storefronts/${storefrontId}`,
    { status },
  );
  return data;
}

export async function fetchAdminCustomers(params: {
  search?: string;
  page?: number;
  page_size?: number;
}): Promise<{ items: AdminCustomerSummary[]; total: number; page: number; page_size: number }> {
  const { data } = await adminClient.get("/admin/customers", { params });
  return data;
}

export async function fetchAdminCustomerOrders(
  email: string,
): Promise<AdminCustomerOrder[]> {
  const { data } = await adminClient.get<AdminCustomerOrder[]>(
    "/admin/customers/orders",
    { params: { email } },
  );
  return data;
}

export async function fetchAdminPlatformTickets(
  status?: string,
): Promise<{ items: AdminPlatformTicket[]; counts: Record<string, number> }> {
  const { data } = await adminClient.get("/admin/support/tickets", {
    params: status && status !== "all" ? { status } : undefined,
  });
  return data;
}

export async function fetchAdminPlatformTicketDetail(
  ticketId: string,
): Promise<AdminPlatformTicketDetail> {
  const { data } = await adminClient.get<AdminPlatformTicketDetail>(
    `/admin/support/tickets/${ticketId}`,
  );
  return data;
}

export async function replyAdminPlatformTicket(
  ticketId: string,
  body: string,
): Promise<void> {
  await adminClient.post(`/admin/support/tickets/${ticketId}/messages`, { body });
}

export async function updateAdminPlatformTicketStatus(
  ticketId: string,
  status: "open" | "in_progress" | "resolved" | "closed",
): Promise<AdminPlatformTicketDetail> {
  const { data } = await adminClient.patch<AdminPlatformTicketDetail>(
    `/admin/support/tickets/${ticketId}`,
    { status },
  );
  return data;
}
