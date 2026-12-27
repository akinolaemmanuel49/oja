import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowUpRight, Lock, Sparkles } from "lucide-react";
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@oja/ui";
import { useEntitlements } from "@/hooks/useEntitlements";
import { AppHref } from "@/routes/constants";
import type { FeatureCode, QuotaResource } from "@/types/billing";

const FEATURE_FALLBACKS: Record<
  FeatureCode,
  { label: string; description: string; minPlan: string }
> = {
  custom_seo: {
    label: "Custom Storefront SEO",
    description: "Customize meta titles, descriptions, OG images, and favicons.",
    minPlan: "Growth",
  },
  promotions_coupons: {
    label: "Coupon Codes",
    description: "Create and manage percentage or fixed-amount promo codes.",
    minPlan: "Growth",
  },
  promotions_referrals: {
    label: "Referral Codes",
    description: "Launch customer referral codes with reward tracking.",
    minPlan: "Growth",
  },
  commerce_analytics: {
    label: "Commerce Analytics",
    description: "Track revenue over time, product views, and top sellers.",
    minPlan: "Growth",
  },
  mailing_list: {
    label: "Mailing List",
    description: "Collect and manage storefront newsletter subscribers.",
    minPlan: "Growth",
  },
  custom_pages: {
    label: "Multiple Custom Pages",
    description: "Publish additional custom pages in Storefront Studio.",
    minPlan: "Growth",
  },
  paystack_subaccounts: {
    label: "Dedicated Paystack Subaccounts",
    description: "Configure dedicated settlement subaccounts per storefront.",
    minPlan: "Free",
  },
  custom_domains: {
    label: "Custom Domains",
    description: "Connect your own custom domain name to your storefront.",
    minPlan: "Enterprise",
  },
};

export function FeatureGate({
  feature,
  mode = "card",
  fallback,
  children,
}: {
  feature: FeatureCode;
  mode?: "card" | "inline";
  fallback?: ReactNode;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const { hasFeature, isGloballyDisabled, getFeatureMeta, planName, isLoading } =
    useEntitlements();

  if (isLoading) {
    return null;
  }

  if (hasFeature(feature)) {
    return <>{children}</>;
  }

  if (fallback !== undefined) {
    return <>{fallback}</>;
  }

  const meta = getFeatureMeta(feature);
  const info = FEATURE_FALLBACKS[feature];
  const label = meta?.label ?? info.label;
  const description = meta?.description ?? info.description;
  const minPlan = meta?.min_plan
    ? meta.min_plan.charAt(0).toUpperCase() + meta.min_plan.slice(1)
    : info.minPlan;

  if (isGloballyDisabled(feature)) {
    if (mode === "inline") {
      return (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-950">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            <span>
              <strong>{label}</strong> is temporarily unavailable — disabled by the
              platform administrator. We&apos;ll notify you by email when it returns.
            </span>
          </div>
        </div>
      );
    }

    return (
      <Card className="border-amber-200 bg-amber-50/50">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500 text-white">
                <AlertTriangle className="h-4 w-4" />
              </span>
              <div>
                <CardTitle className="text-base">{label}</CardTitle>
                <CardDescription className="text-xs text-amber-900/80">
                  Disabled by Platform Administrator
                </CardDescription>
              </div>
            </div>
            <Badge
              variant="outline"
              className="border-amber-300 bg-amber-100 text-amber-900 text-xs"
            >
              Temporarily Disabled
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <p className="text-sm text-amber-950/80">
            This feature has been temporarily paused platform-wide for maintenance
            or review. Your existing data is safe, and you&apos;ll receive an email
            notification as soon as it is restored.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (mode === "inline") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
        <div className="flex items-center gap-2 min-w-0">
          <Lock className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span className="truncate">
            <strong>{label}</strong> requires the <strong>{minPlan}</strong> plan
            (current: {planName}).
          </span>
        </div>
        <Button
          type="button"
          size="xs"
          variant="outline"
          className="bg-white"
          onClick={() => navigate(AppHref.billingRoute)}
        >
          Upgrade <ArrowUpRight className="ml-1 h-3 w-3" />
        </Button>
      </div>
    );
  }

  return (
    <Card className="border-dashed border-zinc-300 bg-zinc-50/60">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-white">
              <Lock className="h-4 w-4" />
            </span>
            <div>
              <CardTitle className="text-base">{label}</CardTitle>
              <CardDescription className="text-xs">
                Requires {minPlan} plan · Currently on {planName}
              </CardDescription>
            </div>
          </div>
          <Badge variant="outline" className="bg-white text-xs">
            <Sparkles className="mr-1 h-3 w-3 text-amber-500" />
            {minPlan}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-0">
        <p className="text-sm text-muted-foreground">{description}</p>
        <Button
          type="button"
          onClick={() => navigate(AppHref.billingRoute)}
          className="shrink-0"
        >
          Upgrade Plan <ArrowUpRight className="ml-1.5 h-4 w-4" />
        </Button>
      </CardContent>
    </Card>
  );
}

const QUOTA_LABELS: Record<QuotaResource, string> = {
  storefronts: "storefronts",
  products: "products",
  team_members: "team members",
};

export function QuotaBanner({ resource }: { resource: QuotaResource }) {
  const navigate = useNavigate();
  const { getQuota, planName } = useEntitlements();
  const metric = getQuota(resource);

  if (!metric || metric.unlimited || metric.limit <= 0) {
    return null;
  }

  const ratio = metric.used / metric.limit;
  if (ratio < 0.8) {
    return null;
  }

  const exceeded = metric.used >= metric.limit;
  const label = QUOTA_LABELS[resource];

  return (
    <Alert
      variant={exceeded ? "destructive" : "default"}
      className={
        exceeded
          ? "border-red-200 bg-red-50/70 text-red-900"
          : "border-amber-200 bg-amber-50/70 text-amber-900"
      }
    >
      <AlertTriangle className="h-4 w-4" />
      <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs sm:text-sm">
          {exceeded
            ? `You've reached your ${planName} plan limit (${metric.used}/${metric.limit} ${label}). Upgrade to add more.`
            : `You're using ${metric.used} of ${metric.limit} ${label} on your ${planName} plan.`}
        </span>
        <Button
          type="button"
          size="xs"
          variant="outline"
          className="bg-white"
          onClick={() => navigate(AppHref.billingRoute)}
        >
          Upgrade Plan <ArrowUpRight className="ml-1 h-3 w-3" />
        </Button>
      </AlertDescription>
    </Alert>
  );
}
