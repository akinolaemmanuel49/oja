import apiClient from "@/api/client";

export type TicketStatus = "open" | "in_progress" | "resolved" | "closed";
export type TicketCategory = "general" | "order" | "product" | "payment";

export interface SupportMessage {
  id: string;
  ticket_id: string;
  sender_type: "customer" | "merchant" | "system" | string;
  sender_name?: string | null;
  body: string;
  created_at: string;
}

export interface SupportTicket {
  id: string;
  storefront_id?: string | null;
  storefront_name?: string | null;
  scope: string;
  ticket_number: string;
  customer_email: string;
  customer_name?: string | null;
  order_number?: string | null;
  category: TicketCategory | string;
  subject: string;
  status: TicketStatus;
  message_count: number;
  last_message?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SupportTicketDetail extends SupportTicket {
  messages: SupportMessage[];
}

export interface SupportTicketListResponse {
  items: SupportTicket[];
  counts: Record<string, number>;
}

export async function fetchManageTickets(params?: {
  storefrontId?: string;
  status?: string;
}): Promise<SupportTicketListResponse> {
  const { data } = await apiClient.get<SupportTicketListResponse>(
    "/support/manage/tickets",
    {
      params: {
        storefront_id:
          params?.storefrontId && params.storefrontId !== "all"
            ? params.storefrontId
            : undefined,
        status:
          params?.status && params.status !== "all" ? params.status : undefined,
      },
    },
  );
  return data;
}

export async function fetchManageTicketDetail(
  ticketId: string,
): Promise<SupportTicketDetail> {
  const { data } = await apiClient.get<SupportTicketDetail>(
    `/support/manage/tickets/${ticketId}`,
  );
  return data;
}

export async function replyToTicket(
  ticketId: string,
  body: string,
): Promise<SupportMessage> {
  const { data } = await apiClient.post<SupportMessage>(
    `/support/manage/tickets/${ticketId}/messages`,
    { body },
  );
  return data;
}

export async function updateTicketStatus(
  ticketId: string,
  status: TicketStatus,
): Promise<SupportTicketDetail> {
  const { data } = await apiClient.patch<SupportTicketDetail>(
    `/support/manage/tickets/${ticketId}/status`,
    { status },
  );
  return data;
}

export async function fetchPlatformTickets(params?: {
  status?: string;
}): Promise<SupportTicketListResponse> {
  const { data } = await apiClient.get<SupportTicketListResponse>(
    "/support/platform/tickets",
    {
      params: {
        status:
          params?.status && params.status !== "all" ? params.status : undefined,
      },
    },
  );
  return data;
}

export async function createPlatformTicket(payload: {
  category: TicketCategory;
  subject: string;
  message: string;
}): Promise<SupportTicketDetail> {
  const { data } = await apiClient.post<SupportTicketDetail>(
    "/support/platform/tickets",
    payload,
  );
  return data;
}

export async function fetchPlatformTicketDetail(
  ticketId: string,
): Promise<SupportTicketDetail> {
  const { data } = await apiClient.get<SupportTicketDetail>(
    `/support/platform/tickets/${ticketId}`,
  );
  return data;
}

export async function replyPlatformTicket(
  ticketId: string,
  body: string,
): Promise<SupportMessage> {
  const { data } = await apiClient.post<SupportMessage>(
    `/support/platform/tickets/${ticketId}/messages`,
    { body },
  );
  return data;
}
