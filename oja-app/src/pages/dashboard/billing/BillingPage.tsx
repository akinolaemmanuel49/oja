import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import {
  Check,
  CreditCard,
  Mail,
  ShieldCheck,
  Sparkles,
  Store,
  Package,
  Users,
  AlertCircle,
} from "lucide-react";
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
  Input,
  Label,
  Progress,
  Separator,
  toast,
} from "@oja/ui";
import { fetchPlans } from "@/api/billing/fetchPlans";
import { fetchSubscription } from "@/api/billing/fetchSubscription";
import { checkoutSubscription } from "@/api/billing/checkoutSubscription";
import { verifySubscription } from "@/api/billing/verifySubscription";
import { cancelSubscription } from "@/api/billing/cancelSubscription";
import {
  fetchNotificationEmails,
  updateNotificationEmails,
  type NotificationEmailsConfig,
} from "@/api/billing/notificationEmails";
import {
  checkPlanChange,
  type PlanChangeCheck,
} from "@/api/billing/checkPlanChange";
import type { BillingInterval, PlanTier, UsageMetric } from "@/types/billing";
import { AppLoader } from "@/components/loaders/AppLoader";
import type { AxiosError } from "axios";
import type { ErrorResponse } from "@/responses/error";

function formatNairaFromKobo(kobo: number): string {
  const naira = Math.round(kobo / 100);
  if (naira === 0) return "₦0";
  return `₦${naira.toLocaleString("en-NG")}`;
}

function formatLimit(limit: number): string {
  return limit < 0 ? "Unlimited" : limit.toLocaleString();
}

function UsageRow({
  label,
  icon,
  metric,
}: {
  label: string;
  icon: React.ReactNode;
  metric: UsageMetric;
}) {
  const pct = metric.unlimited
    ? 18
    : metric.limit > 0
      ? Math.min(100, Math.round((metric.used / metric.limit) * 100))
      : 100;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
          {icon}
          {label}
        </span>
        <span className="tabular-nums text-muted-foreground">
          <span className="font-semibold text-foreground">{metric.used}</span> /{" "}
          {metric.unlimited ? "Unlimited" : metric.limit}
        </span>
      </div>
      <Progress value={pct} max={100} />
    </div>
  );
}

function NotificationEmailsForm({
  initial,
  onSave,
  saving,
}: {
  initial: NotificationEmailsConfig;
  onSave: (payload: { primary_email: string; extra_emails: string[] }) => void;
  saving: boolean;
}) {
  const [primary, setPrimary] = useState(
    initial.primary_email ?? initial.owner_email ?? "",
  );
  const [extra1, setExtra1] = useState(initial.extra_emails[0] ?? "");
  const [extra2, setExtra2] = useState(initial.extra_emails[1] ?? "");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!primary.trim()) return;
        const extras = [extra1.trim(), extra2.trim()].filter(Boolean);
        onSave({ primary_email: primary.trim(), extra_emails: extras });
      }}
      className="grid gap-4 md:grid-cols-3"
    >
      <div className="space-y-1.5">
        <Label htmlFor="alert-primary-email" className="text-xs">
          Primary Alert Email <span className="text-destructive">*</span>
        </Label>
        <Input
          id="alert-primary-email"
          type="email"
          required
          value={primary}
          onChange={(e) => setPrimary(e.target.value)}
          placeholder={initial.owner_email ?? "owner@yourbrand.com"}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="alert-extra-1" className="text-xs">
          Extra Recipient 1 (optional)
        </Label>
        <Input
          id="alert-extra-1"
          type="email"
          value={extra1}
          onChange={(e) => setExtra1(e.target.value)}
          placeholder="ops@yourbrand.com"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="alert-extra-2" className="text-xs">
          Extra Recipient 2 (optional)
        </Label>
        <Input
          id="alert-extra-2"
          type="email"
          value={extra2}
          onChange={(e) => setExtra2(e.target.value)}
          placeholder="finance@yourbrand.com"
        />
      </div>
      <div className="md:col-span-3 flex items-center justify-between gap-4">
        <p className="text-xs text-muted-foreground">
          Defaults to the workspace owner email ({initial.owner_email ?? "—"}). Up to 2 additional emails can receive plan, beta, and storefront checklist alerts.
        </p>
        <Button type="submit" size="sm" variant="primary" loading={saving}>
          Save Alert Emails
        </Button>
      </div>
    </form>
  );
}

export default function BillingPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [interval, setInterval] = useState<BillingInterval>("monthly");
  const [activePlanTarget, setActivePlanTarget] = useState<string | null>(null);
  const [downgradeCheck, setDowngradeCheck] = useState<PlanChangeCheck | null>(null);
  const [checkingPlanCode, setCheckingPlanCode] = useState<string | null>(null);

  const planRank: Record<string, number> = { free: 0, growth: 1, enterprise: 2 };

  const { data: plans = [], isLoading: isLoadingPlans } = useQuery({
    queryKey: ["billing-plans"],
    queryFn: fetchPlans,
  });

  const { data: subscription, isLoading: isLoadingSub } = useQuery({
    queryKey: ["billing-subscription"],
    queryFn: fetchSubscription,
  });

  const { data: alertEmails } = useQuery({
    queryKey: ["billing-notification-emails"],
    queryFn: fetchNotificationEmails,
  });

  const alertEmailsMutation = useMutation({
    mutationFn: updateNotificationEmails,
    onSuccess: (updated) => {
      queryClient.setQueryData(["billing-notification-emails"], updated);
      toast.success("Alert email recipients updated");
    },
    onError: (err: AxiosError<ErrorResponse>) => {
      toast.error(err.response?.data?.detail || "Could not update alert emails");
    },
  });

  const verifyMutation = useMutation({
    mutationFn: verifySubscription,
    onSuccess: (updated) => {
      queryClient.setQueryData(["billing-subscription"], updated);
      toast.success(`Subscription updated to ${updated.plan_name}`);
    },
    onError: (err: AxiosError<ErrorResponse>) => {
      toast.error(
        err.response?.data?.detail || "Could not verify subscription payment",
      );
    },
  });

  const referenceParam = searchParams.get("reference") || searchParams.get("trxref");
  useEffect(() => {
    if (!referenceParam) return;
    verifyMutation.mutate({ reference: referenceParam });
    const next = new URLSearchParams(searchParams);
    next.delete("reference");
    next.delete("trxref");
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [referenceParam]);

  const checkoutMutation = useMutation({
    mutationFn: checkoutSubscription,
    onSuccess: (res) => {
      setActivePlanTarget(null);
      if (res.authorization_url) {
        window.location.href = res.authorization_url;
        return;
      }
      queryClient.invalidateQueries({ queryKey: ["billing-subscription"] });
      toast.success(res.message);
    },
    onError: (err: AxiosError<ErrorResponse>) => {
      setActivePlanTarget(null);
      toast.error(
        err.response?.data?.detail || "Failed to start subscription checkout",
      );
    },
  });

  const cancelMutation = useMutation({
    mutationFn: cancelSubscription,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["billing-subscription"] });
      toast.success(res.message);
    },
    onError: (err: AxiosError<ErrorResponse>) => {
      toast.error(
        err.response?.data?.detail || "Failed to cancel subscription",
      );
    },
  });

  if (isLoadingPlans || isLoadingSub) {
    return (
      <div className="flex h-64 items-center justify-center">
        <AppLoader />
      </div>
    );
  }

  const handleSelectPlan = (plan: PlanTier) => {
    setActivePlanTarget(plan.code);
    checkoutMutation.mutate({
      plan_code: plan.code,
      billing_interval: interval,
    });
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <span>Organization</span>
            <span>/</span>
            <span className="text-foreground">Billing & Plans</span>
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
            Billing & Subscription
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your workspace tier, resource quotas, and Paystack billing cycle.
          </p>
        </div>

        {/* Billing interval switch */}
        <div className="inline-flex items-center rounded-lg border border-border bg-card p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setInterval("monthly")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              interval === "monthly"
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setInterval("yearly")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              interval === "yearly"
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Yearly
            <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
              Save 20%
            </span>
          </button>
        </div>
      </div>

      {verifyMutation.isPending && (
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Confirming your Paystack payment and activating your plan...
          </AlertDescription>
        </Alert>
      )}

      {/* Current Subscription & Usage */}
      {subscription && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-1 border-border/80">
            <CardHeader className="pb-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Current Plan
                </span>
                <Badge
                  variant={
                    subscription.status === "active"
                      ? "success"
                      : subscription.status === "past_due"
                        ? "warning"
                        : "secondary"
                  }
                >
                  {subscription.status}
                </Badge>
              </div>
              <CardTitle className="text-xl flex items-center gap-2 pt-1">
                <CreditCard className="h-5 w-5 text-primary" />
                {subscription.plan_name}
              </CardTitle>
              <CardDescription>
                {subscription.plan.description}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Platform checkout fee</span>
                  <span className="font-semibold tabular-nums text-foreground">
                    {(subscription.platform_fee_bps / 100).toFixed(2)}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Billing cycle</span>
                  <span className="font-medium capitalize text-foreground">
                    {subscription.plan_code === "free"
                      ? "Free forever"
                      : subscription.billing_interval}
                  </span>
                </div>
                {subscription.current_period_end && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      {subscription.cancel_at_period_end ? "Ends on" : "Renews on"}
                    </span>
                    <span className="font-medium tabular-nums text-foreground">
                      {new Date(subscription.current_period_end).toLocaleDateString()}
                    </span>
                  </div>
                )}
              </div>

              {subscription.plan_code !== "free" &&
                !subscription.cancel_at_period_end && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full text-destructive hover:text-destructive"
                    loading={cancelMutation.isPending}
                    onClick={() => cancelMutation.mutate()}
                  >
                    Cancel renewal
                  </Button>
                )}

              {subscription.cancel_at_period_end && (
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
                  Renewal canceled — your plan remains active until period end.
                </p>
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-2 border-border/80">
            <CardHeader className="pb-4">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Workspace Quotas & Usage</CardTitle>
                  <CardDescription>
                    Live consumption across your organization&apos;s resources.
                  </CardDescription>
                </div>
                <ShieldCheck className="h-5 w-5 text-muted-foreground" />
              </div>
            </CardHeader>
            <CardContent className="space-y-5">
              <UsageRow
                label="Active Storefronts"
                icon={<Store className="h-3.5 w-3.5 text-blue-600" />}
                metric={subscription.usage.storefronts}
              />
              <UsageRow
                label="Catalog Products"
                icon={<Package className="h-3.5 w-3.5 text-emerald-600" />}
                metric={subscription.usage.products}
              />
              <UsageRow
                label="Team Members"
                icon={<Users className="h-3.5 w-3.5 text-violet-600" />}
                metric={subscription.usage.team_members}
              />
            </CardContent>
          </Card>
        </div>
      )}

      <Separator />

      {/* Tier Comparison */}
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            Available Tiers
          </h2>
          <p className="text-sm text-muted-foreground">
            Upgrade anytime via Paystack. Higher tiers unlock more capacity and lower checkout fees.
          </p>
        </div>

        {(() => {
          const isOnActivePaidPlan = Boolean(
            subscription &&
              subscription.plan_code !== "free" &&
              (subscription.status === "active" ||
                subscription.status === "trialing"),
          );
          return (
            <>
              {isOnActivePaidPlan && (
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription className="text-xs">
                    You are currently on an active paid plan ({subscription?.plan_name}). Direct plan switching is disabled while an active paid subscription is running — cancel your current subscription first or wait until the billing period ends.
                  </AlertDescription>
                </Alert>
              )}

              {downgradeCheck && (
                <Alert
                  className={
                    downgradeCheck.has_warnings
                      ? "border-amber-200 bg-amber-50/70 text-amber-950"
                      : undefined
                  }
                >
                  <AlertDescription className="space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">
                        Downgrade readiness check ({downgradeCheck.current_plan_code} → {downgradeCheck.target_plan_code}):
                      </span>
                      <button
                        type="button"
                        className="underline text-muted-foreground hover:text-foreground"
                        onClick={() => setDowngradeCheck(null)}
                      >
                        Dismiss
                      </button>
                    </div>
                    <p>{downgradeCheck.summary}</p>
                    {downgradeCheck.quota_conflicts.length > 0 && (
                      <ul className="list-disc pl-4 space-y-0.5">
                        {downgradeCheck.quota_conflicts.map((c) => (
                          <li key={c.code}>
                            <strong>{c.label}:</strong> {c.detail}
                          </li>
                        ))}
                      </ul>
                    )}
                    {downgradeCheck.feature_conflicts.length > 0 && (
                      <ul className="list-disc pl-4 space-y-0.5">
                        {downgradeCheck.feature_conflicts.map((c) => (
                          <li key={c.code}>
                            <strong>{c.label}:</strong> {c.detail}
                          </li>
                        ))}
                      </ul>
                    )}
                  </AlertDescription>
                </Alert>
              )}

              <div className="grid gap-5 md:grid-cols-3">
                {plans.map((plan) => {
                  const isCurrent = subscription?.plan_code === plan.code;
                  const currentRank = planRank[subscription?.plan_code ?? "free"] ?? 0;
                  const targetRank = planRank[plan.code] ?? 0;
                  const isDowngrade = targetRank < currentRank;
                  const priceKobo =
                    interval === "yearly"
                      ? plan.price_yearly_kobo
                      : plan.price_monthly_kobo;
                  const monthlyEquivalent =
                    interval === "yearly" && priceKobo > 0
                      ? Math.round(priceKobo / 12)
                      : priceKobo;
                  const isRecommended = plan.code === "growth";

                  return (
                    <Card
                      key={plan.code}
                      className={`flex flex-col justify-between transition-all ${
                        isRecommended
                          ? "border-primary/60 ring-1 ring-primary/15 shadow-md"
                          : "border-border/80"
                      }`}
                    >
                      <CardHeader className="space-y-3">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-base">{plan.name}</CardTitle>
                          {isCurrent ? (
                            <Badge variant="secondary">Current</Badge>
                          ) : isRecommended ? (
                            <Badge variant="default">
                              <Sparkles className="h-3 w-3" />
                              Popular
                            </Badge>
                          ) : null}
                        </div>
                        <div className="flex items-baseline gap-1">
                          <span className="text-3xl font-semibold tracking-tight tabular-nums">
                            {formatNairaFromKobo(monthlyEquivalent)}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            / month
                            {interval === "yearly" && priceKobo > 0
                              ? ` (${formatNairaFromKobo(priceKobo)} billed yearly)`
                              : ""}
                          </span>
                        </div>
                        <CardDescription>{plan.description}</CardDescription>
                      </CardHeader>

                      <CardContent className="flex flex-1 flex-col justify-between space-y-6">
                        <div className="space-y-3">
                          <div className="grid grid-cols-3 gap-2 rounded-lg border border-border bg-muted/40 p-2.5 text-center text-xs">
                            <div>
                              <div className="font-semibold tabular-nums text-foreground">
                                {formatLimit(plan.max_storefronts)}
                              </div>
                              <div className="text-[11px] text-muted-foreground">Stores</div>
                            </div>
                            <div>
                              <div className="font-semibold tabular-nums text-foreground">
                                {formatLimit(plan.max_products)}
                              </div>
                              <div className="text-[11px] text-muted-foreground">Products</div>
                            </div>
                            <div>
                              <div className="font-semibold tabular-nums text-foreground">
                                {formatLimit(plan.max_team_members)}
                              </div>
                              <div className="text-[11px] text-muted-foreground">Seats</div>
                            </div>
                          </div>

                          <ul className="space-y-2 text-xs text-muted-foreground">
                            {plan.features.map((feat) => (
                              <li key={feat} className="flex items-start gap-2">
                                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                                <span>{feat}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="space-y-2">
                          <Button
                            variant={
                              isCurrent
                                ? "outline"
                                : isRecommended
                                  ? "primary"
                                  : "secondary"
                            }
                            size="sm"
                            className="w-full"
                            disabled={
                              isCurrent ||
                              isOnActivePaidPlan ||
                              checkoutMutation.isPending
                            }
                            loading={
                              checkoutMutation.isPending &&
                              activePlanTarget === plan.code
                            }
                            onClick={() => handleSelectPlan(plan)}
                          >
                            {isCurrent
                              ? "Current Plan"
                              : isOnActivePaidPlan
                                ? "Cancel current plan to switch"
                                : plan.code === "free"
                                  ? "Switch to Starter"
                                  : `Upgrade to ${plan.name}`}
                          </Button>
                          {isDowngrade && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="xs"
                              className="w-full text-xs text-muted-foreground"
                              loading={checkingPlanCode === plan.code}
                              onClick={async () => {
                                setCheckingPlanCode(plan.code);
                                try {
                                  const res = await checkPlanChange(plan.code);
                                  setDowngradeCheck(res);
                                } catch {
                                  toast.error("Could not check downgrade readiness");
                                } finally {
                                  setCheckingPlanCode(null);
                                }
                              }}
                            >
                              Check downgrade readiness
                            </Button>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </>
          );
        })()}
      </div>

      {alertEmails && (
        <Card className="border-border/80">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Mail className="h-4 w-4 text-primary" />
              Platform &amp; Feature Alert Emails
            </CardTitle>
            <CardDescription>
              Choose who receives feature updates, beta rollout notices, and storefront checklist alerts (instead of emailing every team member).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <NotificationEmailsForm
              key={alertEmails.effective_emails.join(",")}
              initial={alertEmails}
              saving={alertEmailsMutation.isPending}
              onSave={(payload) => alertEmailsMutation.mutate(payload)}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
