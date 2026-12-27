import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  BarChart3,
  Eye,
  Package,
  ReceiptText,
  ShoppingBag,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  StatCard,
} from "@oja/ui";
import { fetchStorefronts } from "@/api/storefronts/fetchStorefronts";
import {
  fetchCommerceAnalytics,
  type CommerceAnalytics,
} from "@/api/analytics/fetchCommerceAnalytics";
import { AppLoader } from "@/components/loaders/AppLoader";
import { FeatureGate } from "@/components/billing/FeatureGate";
import { useEntitlements } from "@/hooks/useEntitlements";

const RANGES = [
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
];

function money(value: number) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(value || 0);
}

function SalesChart({ series }: { series: CommerceAnalytics["sales_series"] }) {
  const max = Math.max(1, ...series.map((d) => d.revenue));
  if (series.length === 0) {
    return (
      <p className="py-12 text-center text-sm text-muted-foreground">
        No sales in this period yet.
      </p>
    );
  }
  return (
    <div className="flex gap-3 pt-4">
      {/* Y-axis scale */}
      <div className="flex h-48 shrink-0 flex-col justify-between pb-5 text-right text-[10px] tabular-nums text-muted-foreground">
        <span>{money(max)}</span>
        <span>{money(Math.round(max / 2))}</span>
        <span>{money(0)}</span>
      </div>

      {/* Plot area */}
      <div className="relative flex-1 overflow-x-auto">
        <div className="relative flex h-48 min-w-full items-stretch gap-1.5 border-b border-l border-zinc-200 px-2 pb-0">
          {/* Subtle horizontal gridlines */}
          <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-zinc-200/70" />
          <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-zinc-200/70" />

          {series.map((point) => {
            const pct = point.revenue > 0 ? Math.max(4, (point.revenue / max) * 100) : 0;
            return (
              <div
                key={point.date}
                className="group relative flex h-full min-w-9 flex-1 flex-col items-center justify-end"
              >
                <div className="pointer-events-none absolute -top-7 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded bg-zinc-900 px-2 py-0.5 text-[10px] font-medium text-white shadow group-hover:block">
                  {point.date}: {money(point.revenue)} ({point.orders} {point.orders === 1 ? "order" : "orders"})
                </div>
                <div className="flex h-full w-full items-end">
                  <div
                    className={`w-full rounded-t transition-all ${
                      point.revenue > 0
                        ? "min-h-[4px] bg-emerald-500/85 group-hover:bg-emerald-600"
                        : "h-[2px] bg-zinc-200"
                    }`}
                    style={point.revenue > 0 ? { height: `${pct}%` } : undefined}
                    title={`${point.date}: ${money(point.revenue)} (${point.orders} orders)`}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 px-2 pt-1.5">
          {series.map((point) => (
            <div
              key={`${point.date}-lbl`}
              className="min-w-9 flex-1 text-center text-[10px] tabular-nums text-muted-foreground"
            >
              {point.date.slice(5)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function AnalyticsPage() {
  const { hasFeature } = useEntitlements();
  const canViewAnalytics = hasFeature("commerce_analytics");
  const [storefrontId, setStorefrontId] = useState("all");
  const [days, setDays] = useState("30");

  const { data: storefrontsData } = useQuery({
    queryKey: ["storefronts", 1, 100],
    queryFn: fetchStorefronts,
    enabled: canViewAnalytics,
  });

  const analyticsQuery = useQuery({
    queryKey: ["commerce-analytics", storefrontId, days],
    queryFn: () =>
      fetchCommerceAnalytics({
        storefrontId,
        days: Number(days),
        limit: 10,
      }),
    enabled: canViewAnalytics,
  });

  const analytics = analyticsQuery.data;

  const stats = useMemo(
    () => [
      {
        label: "Revenue",
        value: money(analytics?.summary.revenue ?? 0),
        icon: <TrendingUp className="h-4 w-4" />,
      },
      {
        label: "Paid orders",
        value: String(analytics?.summary.paid_orders ?? 0),
        icon: <ReceiptText className="h-4 w-4" />,
      },
      {
        label: "Buying customers",
        value: String(analytics?.summary.customers ?? 0),
        icon: <Users className="h-4 w-4" />,
      },
      {
        label: "Avg. order value",
        value: money(analytics?.summary.average_order_value ?? 0),
        icon: <ShoppingBag className="h-4 w-4" />,
      },
    ],
    [analytics],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        description="Sales, product performance, and shopper behavior across your storefronts."
        actions={
          canViewAnalytics ? (
            <div className="flex gap-2">
              <Select value={storefrontId} onValueChange={setStorefrontId}>
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white">
                  <SelectItem value="all">All storefronts</SelectItem>
                  {(storefrontsData?.data ?? []).map((sf) => (
                    <SelectItem key={sf.id} value={sf.id}>
                      {sf.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={days} onValueChange={setDays}>
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white">
                  {RANGES.map((r) => (
                    <SelectItem key={r.value} value={r.value}>
                      {r.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : undefined
        }
      />

      <FeatureGate feature="commerce_analytics">
        {analyticsQuery.isLoading ? (
        <div className="flex h-64 items-center justify-center">
          <AppLoader />
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((s) => (
              <StatCard key={s.label} label={s.label} value={s.value} icon={s.icon} />
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="h-4 w-4" /> Revenue over time
                </CardTitle>
                <CardDescription>Daily revenue for paid orders.</CardDescription>
              </CardHeader>
              <CardContent>
                <SalesChart series={analytics?.sales_series ?? []} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Eye className="h-4 w-4" /> Most viewed products
                </CardTitle>
                <CardDescription>Product detail views in this period.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {(analytics?.most_viewed ?? []).length === 0 && (
                  <p className="text-sm text-muted-foreground">No view events recorded yet.</p>
                )}
                {analytics?.most_viewed.map((item, i) => {
                  const hasVariants =
                    item.product_type === "variable" &&
                    item.min_price != null &&
                    item.max_price != null;
                  const priceLabel = hasVariants
                    ? item.min_price === item.max_price
                      ? money(item.min_price ?? 0)
                      : `${money(item.min_price ?? 0)} – ${money(item.max_price ?? 0)}`
                    : money(item.base_price ?? 0);
                  return (
                    <Link
                      key={item.product_id}
                      to={`/products/${item.product_id}`}
                      className="group flex items-center justify-between gap-3 rounded-lg border border-transparent p-1.5 -mx-1.5 transition-colors hover:border-border hover:bg-muted/40"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-5 shrink-0 text-xs font-medium text-muted-foreground">
                          #{i + 1}
                        </span>
                        <div className="h-9 w-9 shrink-0 overflow-hidden rounded-md border bg-muted flex items-center justify-center">
                          {item.main_image_url ? (
                            <img
                              src={item.main_image_url}
                              alt={item.name ?? "Product"}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <Package className="h-4 w-4 text-muted-foreground" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium group-hover:underline">
                            {item.name || `Product ${item.product_id.slice(0, 8)}`}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {priceLabel}
                            {hasVariants && item.variant_count
                              ? ` · ${item.variant_count} variants`
                              : ""}
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-medium tabular-nums">
                        {item.views} views
                      </span>
                    </Link>
                  );
                })}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-4 w-4" /> Top performing products
              </CardTitle>
              <CardDescription>Ranked by revenue from paid orders.</CardDescription>
            </CardHeader>
            <CardContent>
              {(analytics?.top_products ?? []).length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No product sales in this period yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                        <th className="py-2">Product</th>
                        <th className="py-2">Units sold</th>
                        <th className="py-2 text-right">Revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analytics?.top_products.map((p) => (
                        <tr key={p.id} className="border-b last:border-0">
                          <td className="py-3">
                            <div className="flex items-center gap-3">
                              <div className="h-10 w-10 overflow-hidden rounded bg-muted">
                                {p.main_image_url && (
                                  <img src={p.main_image_url} alt="" className="h-full w-full object-cover" />
                                )}
                              </div>
                              <span className="font-medium">{p.name}</span>
                            </div>
                          </td>
                          <td className="py-3">{p.units_sold}</td>
                          <td className="py-3 text-right font-semibold">{money(p.revenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
        )}
      </FeatureGate>
    </div>
  );
}
