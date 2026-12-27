import { createContext, useContext } from "react";
import type {
  FeatureCode,
  FeatureMeta,
  QuotaResource,
  TenantSubscription,
  UsageMetric,
} from "@/types/billing";

export type EntitlementContextType = {
  subscription: TenantSubscription | undefined;
  planCode: string;
  planName: string;
  isLoading: boolean;
  hasFeature: (feature: FeatureCode) => boolean;
  isGloballyDisabled: (feature: FeatureCode) => boolean;
  getFeatureMeta: (feature: FeatureCode) => FeatureMeta | undefined;
  getQuota: (resource: QuotaResource) => UsageMetric | undefined;
  isQuotaExceeded: (resource: QuotaResource) => boolean;
};

export const EntitlementContext = createContext<
  EntitlementContextType | undefined
>(undefined);

export function useEntitlements(): EntitlementContextType {
  const ctx = useContext(EntitlementContext);
  if (!ctx) {
    throw new Error("useEntitlements must be used within EntitlementProvider");
  }
  return ctx;
}
