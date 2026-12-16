import apiClient from "../client";

export interface MailingSubscriber {
  id: string;
  storefront_id: string;
  email: string;
  first_name?: string | null;
  last_name?: string | null;
  status: string;
  source: string;
  subscribed_at: string;
  unsubscribed_at?: string | null;
}

export const fetchMailingSubscribers = async (params: {
  storefrontId?: string;
}): Promise<{ items: MailingSubscriber[]; total: number }> => {
  const { data } = await apiClient.get<{ items: MailingSubscriber[]; total: number }>(
    "/mailing/subscribers",
    {
      params: {
        storefront_id: params.storefrontId && params.storefrontId !== "all" ? params.storefrontId : undefined,
        limit: 500,
      },
    },
  );
  return data;
};
