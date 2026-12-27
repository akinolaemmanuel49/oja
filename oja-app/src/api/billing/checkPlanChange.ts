import apiClient from "@/api/client";

export type PlanConflict = {
  kind: "quota" | "feature";
  code: string;
  label: string;
  detail: string;
};

export type PlanChangeCheck = {
  current_plan_code: string;
  target_plan_code: string;
  direction: "upgrade" | "downgrade" | "same";
  allowed: boolean;
  blocked_by_active_paid_plan: boolean;
  has_warnings: boolean;
  quota_conflicts: PlanConflict[];
  feature_conflicts: PlanConflict[];
  summary: string;
};

export async function checkPlanChange(
  targetPlan: string,
): Promise<PlanChangeCheck> {
  const { data } = await apiClient.get<PlanChangeCheck>(
    "/billing/plan-change-check",
    { params: { target_plan: targetPlan } },
  );
  return data;
}
