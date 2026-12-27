import apiClient from "@/api/client";

export type ChannelType =
  | "email"
  | "whatsapp"
  | "instagram"
  | "facebook"
  | "telegram"
  | "x";

export type CampaignCategory =
  | "promotion"
  | "announcement"
  | "product_launch"
  | "newsletter";

export interface ChannelConfig {
  id: string;
  storefront_id: string;
  channel_type: ChannelType;
  label?: string | null;
  handle_or_url: string;
  contact_url: string;
  is_enabled: boolean;
  show_on_storefront: boolean;
  has_api_credentials?: boolean;
  created_at: string;
  updated_at: string;
}

export interface EmailTemplate {
  id: string;
  storefront_id?: string | null;
  name: string;
  header_json: Record<string, unknown>;
  footer_json: Record<string, unknown>;
  theme_json: Record<string, unknown>;
  transactional_json?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface DispatchResultEntry {
  status: string;
  via?: string;
  recipients?: number;
  error?: string;
}

export interface ChannelCampaign {
  id: string;
  storefront_id?: string | null;
  title: string;
  subject?: string | null;
  body: string;
  html_body?: string | null;
  design_json?: Record<string, unknown> | null;
  channel_payloads?: Record<string, unknown> | null;
  recipient_emails?: string[] | null;
  dispatch_results?: Record<string, DispatchResultEntry> | null;
  category: CampaignCategory | string;
  channels: ChannelType[];
  cta_label?: string | null;
  cta_url?: string | null;
  status: "draft" | "sent" | "shared" | string;
  email_recipients_count: number;
  sent_at?: string | null;
  created_at: string;
  updated_at: string;
  copy_text: string;
  share_links: Record<string, string>;
}

export async function fetchChannelConfigs(
  storefrontId?: string,
): Promise<ChannelConfig[]> {
  const { data } = await apiClient.get<ChannelConfig[]>("/channels/configs", {
    params: storefrontId ? { storefront_id: storefrontId } : undefined,
  });
  return data;
}

export async function upsertChannelConfig(payload: {
  storefront_id: string;
  channel_type: ChannelType;
  label?: string;
  handle_or_url: string;
  is_enabled: boolean;
  show_on_storefront: boolean;
  credentials_json?: Record<string, string>;
}): Promise<ChannelConfig> {
  const { data } = await apiClient.put<ChannelConfig>("/channels/configs", payload);
  return data;
}

export async function fetchCampaigns(
  storefrontId?: string,
): Promise<ChannelCampaign[]> {
  const { data } = await apiClient.get<ChannelCampaign[]>("/channels/campaigns", {
    params: storefrontId ? { storefront_id: storefrontId } : undefined,
  });
  return data;
}

export async function createCampaign(payload: {
  storefront_id?: string;
  title: string;
  subject?: string;
  body: string;
  html_body?: string;
  design_json?: Record<string, unknown>;
  channel_payloads?: Record<string, unknown>;
  recipient_emails?: string[];
  category: CampaignCategory;
  channels: ChannelType[];
  cta_label?: string;
  cta_url?: string;
}): Promise<ChannelCampaign> {
  const { data } = await apiClient.post<ChannelCampaign>(
    "/channels/campaigns",
    payload,
  );
  return data;
}

export async function dispatchCampaign(
  campaignId: string,
): Promise<ChannelCampaign> {
  const { data } = await apiClient.post<ChannelCampaign>(
    `/channels/campaigns/${campaignId}/dispatch`,
  );
  return data;
}

export async function fetchEmailTemplate(
  storefrontId?: string,
): Promise<EmailTemplate | null> {
  const { data } = await apiClient.get<EmailTemplate | null>(
    "/channels/email-template",
    {
      params: storefrontId ? { storefront_id: storefrontId } : undefined,
    },
  );
  return data;
}

export async function upsertEmailTemplate(payload: {
  storefront_id?: string | null;
  name?: string;
  header_json: Record<string, unknown>;
  footer_json: Record<string, unknown>;
  theme_json: Record<string, unknown>;
  transactional_json?: Record<string, unknown>;
}): Promise<EmailTemplate> {
  const { data } = await apiClient.put<EmailTemplate>(
    "/channels/email-template",
    payload,
  );
  return data;
}

export async function previewTransactionalEmail(payload: {
  kind: "order_confirmation" | "order_status";
  store_name: string;
  header_json: Record<string, unknown>;
  footer_json: Record<string, unknown>;
  theme_json: Record<string, unknown>;
  transactional_json: Record<string, unknown>;
}): Promise<{ subject: string; html: string }> {
  const { data } = await apiClient.post<{ subject: string; html: string }>(
    "/channels/email-template/preview-transactional",
    payload,
  );
  return data;
}
