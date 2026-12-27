import apiClient from "@/api/client";

export type NotificationEmailsConfig = {
  primary_email: string | null;
  extra_emails: string[];
  owner_email: string | null;
  effective_emails: string[];
};

export async function fetchNotificationEmails(): Promise<NotificationEmailsConfig> {
  const { data } = await apiClient.get<NotificationEmailsConfig>(
    "/billing/notification-emails",
  );
  return data;
}

export async function updateNotificationEmails(payload: {
  primary_email: string;
  extra_emails: string[];
}): Promise<NotificationEmailsConfig> {
  const { data } = await apiClient.put<NotificationEmailsConfig>(
    "/billing/notification-emails",
    payload,
  );
  return data;
}
