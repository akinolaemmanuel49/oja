import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  BarChart3,
  Eye,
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
    return <p className="py-12 text-center text-sm text-muted-foreground">No sales in this period yet.</p>;
  }
  return (
    <div className="flex h-56 items-end gap-1 overflow-x-auto pt-4">
      {series.map((point) => (
        <div key={point.date} className="group flex min-w-8 flex-1 flex-col items-center gap-1">
          <div className="relative flex h-full w-full items-end">
            <div
              className="w-full rounded-t bg-emerald-500/80 transition-all group-hover:bg-emerald-600"
              style={{ height: `${Math.max(3, (point.revenue / max) * 100)}%` }}
              title={`${point.date}: ${money(point.revenue)} (${point.orders} orders)`}
            />
          </div>
          <span className="text-[9px] text-muted-foreground">{point.date.slice(5)}</span>
        </div>
      ))}
    </div>
  );
}

export default function AnalyticsPage() {
  const [storefrontId, setStorefrontId] = useState("all");
  const [days, setDays] = useState("30");

  const { data: storefrontsData } = useQuery({
    queryKey: ["storefronts", 1, 100],
    queryFn: fetchStorefronts,
  });

  const analyticsQuery = useQuery({
    queryKey: ["commerce-analytics", storefrontId, days],
    queryFn: () =>
      fetchCommerceAnalytics({
        storefrontId,
        days: Number(days),
        limit: 10,
      }),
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
        }
      />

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
                {analytics?.most_viewed.map((item, i) => (
                  <div key={item.product_id} className="flex items-center justify-between gap-3 text-sm">
                    <span className="truncate">
                      <span className="mr-2 text-xs text-muted-foreground">#{i + 1}</span>
                      <span className="font-mono text-xs">{item.product_id.slice(0, 8)}</span>
                    </span>
                    <span className="font-medium">{item.views} views</span>
                  </div>
                ))}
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
    </div>
  );
}
