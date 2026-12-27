import apiClient from "@/api/client";

export type StorefrontChecklistItem = {
  key: string;
  label: string;
  completed: boolean;
  critical: boolean;
  detail: string;
};

export type StorefrontChecklist = {
  storefront_id: string;
  status: string;
  ready_to_publish: boolean;
  critical_failures: string[];
  non_critical_failures: string[];
  unpublish_scheduled_at?: string | null;
  unpublish_reason?: string | null;
  items: StorefrontChecklistItem[];
};

export async function fetchStorefrontChecklist(
  storefrontId: string,
  verifyPaystack = true,
): Promise<StorefrontChecklist> {
  const { data } = await apiClient.get<StorefrontChecklist>(
    `/storefronts/${storefrontId}/checklist`,
    { params: { verify_paystack: verifyPaystack } },
  );
  return data;
}
