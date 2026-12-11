import apiClient from "@/api/client";
import type { PlanTier } from "@/types/billing";

export const fetchPlans = async (): Promise<PlanTier[]> => {
  const { data } = await apiClient.get<PlanTier[]>("/billing/plans");
  return data;
};
