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
  created_at: string;
  updated_at: string;
}

export interface ChannelCampaign {
  id: string;
  storefront_id?: string | null;
  title: string;
  subject?: string | null;
  body: string;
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
