import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Store,
  Package,
  Users,
  Group as GroupIcon,
  Plus,
  ArrowRight,
  CreditCard,
  ReceiptText,
  TrendingUp,
  Megaphone,
  LifeBuoy,
  TicketPercent,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
  Progress,
  StatCard,
} from "@oja/ui";
import { AnimatedNumber, Stagger, StaggerItem } from "@oja/motion-design";
import { useAuth } from "@/hooks/useAuth";
import { getDashboardData } from "@/api/analytics/getDashboardData";
import { fetchSubscription } from "@/api/billing/fetchSubscription";
import { fetchCommerceAnalytics } from "@/api/analytics/fetchCommerceAnalytics";
import { fetchManageTickets } from "@/api/support/support";
import { AppLoader } from "@/components/loaders/AppLoader";
import { AppHref } from "@/routes/constants";

export default function DashboardHome() {
  const { userWithPermissions, isLoading: isLoadingAuth } = useAuth();
  const navigate = useNavigate();

  const perms = userWithPermissions?.permissions ?? [];
  const has = (p: string) => perms.includes(p) || perms.includes("*");

  const { data: dashboardData, isLoading: isLoadingDashboard } = useQuery({
    queryKey: ["analytics-dashboard"],
    queryFn: getDashboardData,
    enabled: Boolean(userWithPermissions?.user),
  });

  const canReadBilling = has("billing:read");
  const { data: subscription } = useQuery({
    queryKey: ["billing-subscription"],
    queryFn: fetchSubscription,
    enabled: Boolean(userWithPermissions?.user && canReadBilling),
    retry: false,
  });

  const { data: commerce } = useQuery({
    queryKey: ["commerce-analytics-home"],
    queryFn: () => fetchCommerceAnalytics({ days: 30, limit: 5 }),
    enabled: has("analytics:read") && Boolean(userWithPermissions?.user),
  });

  const { data: openTicketsData } = useQuery({
    queryKey: ["support-tickets-home-open"],
    queryFn: () => fetchManageTickets({ status: "open" }),
    enabled: has("orders:read") && Boolean(userWithPermissions?.user),
    retry: false,
  });
  const openTicketsCount =
    openTicketsData?.counts?.open ?? openTicketsData?.items?.length ?? 0;

  const kpiCards = useMemo(() => {
    const all = [
      {
        title: "Active Storefronts",
        permission: "storefronts:read",
        icon: <Store className="h-4 w-4" />,
        count: dashboardData?.TotalActiveStorefrontsCount ?? 0,
        subtitle: "Published & live stores",
        href: AppHref.storefrontsRoute,
      },
      {
        title: "Catalog Products",
        permission: "products:read",
        icon: <Package className="h-4 w-4" />,
        count: dashboardData?.TotalVisibleProductsCount ?? 0,
        subtitle: "Visible across storefronts",
        href: AppHref.productsRoute,
      },
      {
        title: "Team Members",
        permission: "users:read",
        icon: <Users className="h-4 w-4" />,
        count: dashboardData?.TotalUsersCount ?? 0,
        subtitle: "Organization seats",
        href: AppHref.usersRoute,
      },
      {
        title: "Permission Groups",
        permission: "groups:read",
        icon: <GroupIcon className="h-4 w-4" />,
        count: dashboardData?.TotalGroupsCount ?? 0,
        subtitle: "Role access policies",
        href: AppHref.groupsRoute,
      },
    ];
    return all.filter((c) => has(c.permission));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dashboardData, perms]);

  const quickActions = [
    {
      label: "Create a storefront",
      description: "Set up a custom branded store and Paystack settlement",
      href: AppHref.createStorefrontRoute,
      permission: "storefronts:create",
      icon: <Store className="h-4 w-4 text-blue-600" />,
    },
    {
      label: "Add a catalog product",
      description: "Simple or multi-attribute variant products with SKUs",
      href: AppHref.createProductRoute,
      permission: "products:create",
      icon: <Package className="h-4 w-4 text-emerald-600" />,
    },
    {
      label: "Review orders",
      description: "Inspect recent customer orders and update fulfillment status",
      href: AppHref.ordersRoute,
      permission: "orders:read",
      icon: <ReceiptText className="h-4 w-4 text-violet-600" />,
    },
    {
      label: "Explore analytics",
      description: "Track revenue, top products, and shopper behavior",
      href: AppHref.analyticsRoute,
      permission: "analytics:read",
      icon: <TrendingUp className="h-4 w-4 text-sky-600" />,
    },
    {
      label: "Channels & campaigns",
      description: "Design WYSIWYG emails, social posts, and manage connected channels",
      href: AppHref.channelsRoute,
      permission: "marketing:read",
      icon: <Megaphone className="h-4 w-4 text-pink-600" />,
    },
    {
      label: "Customer support",
      description: "Reply to storefront shopper tickets and order inquiries",
      href: AppHref.supportRoute,
      permission: "orders:read",
      icon: <LifeBuoy className="h-4 w-4 text-teal-600" />,
    },
    {
      label: "Create a promotion",
      description: "Launch coupons, referral codes, and discounts",
      href: AppHref.promotionsRoute,
      permission: "promotions:read",
      icon: <TicketPercent className="h-4 w-4 text-indigo-600" />,
    },
    {
      label: "Manage billing & plan",
      description: "Monitor resource quotas and switch subscription tiers",
      href: AppHref.billingRoute,
      permission: "billing:read",
      icon: <CreditCard className="h-4 w-4 text-amber-600" />,
    },
  ].filter((a) => has(a.permission));

  if (isLoadingAuth || isLoadingDashboard) {
    return (
      <div className="flex h-64 items-center justify-center">
        <AppLoader />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Welcome back, ${userWithPermissions?.user?.first_name ?? "there"}`}
        description="Real-time overview of your storefronts, catalog, and organization."
        actions={
          <>
            {has("products:create") && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(AppHref.createProductRoute)}
              >
                <Plus className="h-4 w-4" />
                New Product
              </Button>
            )}
            {has("storefronts:create") && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => navigate(AppHref.createStorefrontRoute)}
              >
                <Plus className="h-4 w-4" />
                New Storefront
              </Button>
            )}
          </>
        }
      />

      {/* KPI Row */}
      <Stagger className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((c) => (
          <StaggerItem key={c.title}>
            <StatCard
              label={c.title}
              value={<AnimatedNumber value={c.count} />}
              subtitle={c.subtitle}
              icon={c.icon}
              onClick={() => navigate(c.href)}
            />
          </StaggerItem>
        ))}
      </Stagger>

      {has("analytics:read") && commerce && (
        <Card className="border-border/80">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4" /> Commerce pulse
              </CardTitle>
              <CardDescription>Paid orders and revenue in the last 30 days.</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              {openTicketsCount > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigate(AppHref.supportRoute)}
                  className="border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                >
                  <LifeBuoy className="mr-1.5 h-3.5 w-3.5" />
                  {openTicketsCount} open ticket{openTicketsCount === 1 ? "" : "s"}
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(AppHref.analyticsRoute)}
              >
                Full analytics <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <div>
              <p className="text-2xl font-semibold">
                {new Intl.NumberFormat("en-NG", {
                  style: "currency",
                  currency: "NGN",
                  maximumFractionDigits: 0,
                }).format(commerce.summary.revenue)}
              </p>
              <p className="text-xs text-muted-foreground">Revenue</p>
            </div>
            <div>
              <p className="text-2xl font-semibold">{commerce.summary.paid_orders}</p>
              <p className="text-xs text-muted-foreground">Paid orders</p>
            </div>
            <div>
              <p className="text-2xl font-semibold">
                {new Intl.NumberFormat("en-NG", {
                  style: "currency",
                  currency: "NGN",
                  maximumFractionDigits: 0,
                }).format(commerce.summary.average_order_value)}
              </p>
              <p className="text-xs text-muted-foreground">Average order value</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Main Split: Quick Actions + Workspace Plan */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2 border-border/80">
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
            <CardDescription>
              Common workflows across your commerce workspace (or press{" "}
              <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium">
                ⌘K
              </kbd>{" "}
              anytime).
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {quickActions.length > 0 ? (
              quickActions.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => navigate(item.href)}
                  className="group flex items-start justify-between gap-3 rounded-lg border border-border/80 bg-background p-4 text-left transition-all hover:border-gray-300 hover:shadow-xs"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/40">
                      {item.icon}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-foreground">
                        {item.label}
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">
                        {item.description}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
                </button>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">
                No workspace actions are enabled for your role yet.
              </p>
            )}
          </CardContent>
        </Card>

        {subscription && (
          <Card className="border-border/80">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Plan & Quotas</CardTitle>
                <Badge variant="secondary">{subscription.plan_name}</Badge>
              </div>
              <CardDescription>
                Platform fee:{" "}
                <span className="font-medium text-foreground tabular-nums">
                  {(subscription.platform_fee_bps / 100).toFixed(2)}%
                </span>{" "}
                per order
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {(
                [
                  ["Storefronts", subscription.usage.storefronts],
                  ["Products", subscription.usage.products],
                  ["Team Seats", subscription.usage.team_members],
                ] as const
              ).map(([label, metric]) => {
                const pct = metric.unlimited
                  ? 18
                  : metric.limit > 0
                    ? Math.min(100, Math.round((metric.used / metric.limit) * 100))
                    : 100;
                return (
                  <div key={label} className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">{label}</span>
                      <span className="tabular-nums font-medium text-foreground">
                        {metric.used} /{" "}
                        {metric.unlimited ? "∞" : metric.limit}
                      </span>
                    </div>
                    <Progress value={pct} max={100} />
                  </div>
                );
              })}

              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => navigate(AppHref.billingRoute)}
              >
                Manage Billing
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
