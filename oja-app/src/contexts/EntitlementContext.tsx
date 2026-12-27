import { useCallback, useMemo, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchSubscription } from "@/api/billing/fetchSubscription";
import { useAuth } from "@/hooks/useAuth";
import {
  EntitlementContext,
  type EntitlementContextType,
} from "@/hooks/useEntitlements";
import type { FeatureCode, QuotaResource } from "@/types/billing";

export function EntitlementProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();

  const { data: subscription, isLoading } = useQuery({
    queryKey: ["billing-subscription"],
    queryFn: fetchSubscription,
    enabled: isAuthenticated,
    staleTime: 2 * 60 * 1000,
    retry: false,
  });

  const hasFeature = useCallback(
    (feature: FeatureCode): boolean => {
      if (!subscription?.entitlements) return false;
      return Boolean(subscription.entitlements[feature]);
    },
    [subscription],
  );

  const isGloballyDisabled = useCallback(
    (feature: FeatureCode): boolean =>
      Boolean(subscription?.globally_disabled_features?.includes(feature)),
    [subscription],
  );

  const getFeatureMeta = useCallback(
    (feature: FeatureCode) =>
      subscription?.feature_catalog?.find((f) => f.code === feature),
    [subscription],
  );

  const getQuota = useCallback(
    (resource: QuotaResource) => subscription?.usage?.[resource],
    [subscription],
  );

  const isQuotaExceeded = useCallback(
    (resource: QuotaResource): boolean => {
      const metric = subscription?.usage?.[resource];
      if (!metric || metric.unlimited) return false;
      return metric.used >= metric.limit;
    },
    [subscription],
  );

  const value = useMemo<EntitlementContextType>(
    () => ({
      subscription,
      planCode: subscription?.plan_code ?? "free",
      planName: subscription?.plan_name ?? "Starter",
      isLoading,
      hasFeature,
      isGloballyDisabled,
      getFeatureMeta,
      getQuota,
      isQuotaExceeded,
    }),
    [
      subscription,
      isLoading,
      hasFeature,
      isGloballyDisabled,
      getFeatureMeta,
      getQuota,
      isQuotaExceeded,
    ],
  );

  return (
    <EntitlementContext.Provider value={value}>
      {children}
    </EntitlementContext.Provider>
  );
}
