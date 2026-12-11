import apiClient from "@/api/client";

export const cancelSubscription = async (): Promise<{
  status: string;
  cancel_at_period_end: boolean;
  message: string;
}> => {
  const { data } = await apiClient.post("/billing/cancel");
  return data;
};
