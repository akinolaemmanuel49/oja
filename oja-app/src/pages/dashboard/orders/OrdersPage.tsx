import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  Avatar,
  Button,
  Card,
  CardContent,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  toast,
} from "@oja/ui";
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  FilterX,
  PackageCheck,
  ReceiptText,
  RefreshCw,
  Search,
  ShoppingBag,
} from "lucide-react";
import { fetchStorefronts } from "@/api/storefronts/fetchStorefronts";
import { fetchTenantOrders } from "@/api/orders/fetchTenantOrders";
import { updateOrderStatus } from "@/api/orders/updateOrderStatus";
import type { OrderStatus, StorefrontOrder } from "@/types/order";
import { ORDER_STATUSES, ORDER_STATUS_LABELS } from "@/types/order";
import { OrderStatusBadge } from "@/components/orders/OrderStatusBadge";
import { OrderStatusMenu } from "@/components/orders/OrderStatusMenu";
import {
  formatMoney,
  formatOrderDate,
  formatOrderTime,
  isTerminal,
} from "@/components/orders/orderStatus";
import { usePermissions } from "@/hooks/usePermissions";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { FadeUp } from "@oja/motion-design";
import { motion } from "motion/react";

const FILTERS: Array<OrderStatus | "all"> = [
  "all",
  "pending",
  "paid",
  "processing",
  "completed",
  "cancelled",
  "failed",
];

const PAYMENT_DOMAINS: Array<"all" | "test" | "live"> = ["all", "test", "live"];

export default function OrdersPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can } = usePermissions();
  const canUpdate = can("orders:update");

  const [statusFilter, setStatusFilter] = useState<OrderStatus | "all">("all");
  const [storefrontFilter, setStorefrontFilter] = useState("all");
  const [paymentDomain, setPaymentDomain] = useState<"all" | "test" | "live">("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput.trim().toLowerCase()), 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  const { data: storefrontsData } = useQuery({
    queryKey: ["storefronts", 1, 100],
    queryFn: fetchStorefronts,
  });

  const storefronts = storefrontsData?.data ?? [];

  const ordersQuery = useQuery({
    queryKey: ["orders", storefrontFilter, paymentDomain],
    queryFn: fetchTenantOrders,
  });

  const counts = useMemo(() => {
    const all = ordersQuery.data ?? [];
    const byStatus = {} as Record<OrderStatus, number>;
    for (const s of ORDER_STATUSES) byStatus[s] = 0;
    for (const o of all) byStatus[o.status] += 1;
    return { total: all.length, byStatus };
  }, [ordersQuery.data]);

  const filtered = useMemo(() => {
    let list = ordersQuery.data ?? [];
    if (statusFilter !== "all") {
      list = list.filter((o) => o.status === statusFilter);
    }
    if (search) {
      list = list.filter((o) => {
        const email = o.customer_email ?? "";
        const name = o.customer_name ?? "";
        const store = o.storefront_name ?? "";
        const discountCode = o.discount_code ?? "";
        const referralCode = o.referral_code ?? "";
        return (
          o.order_number.toLowerCase().includes(search) ||
          email.toLowerCase().includes(search) ||
          name.toLowerCase().includes(search) ||
          store.toLowerCase().includes(search) ||
          discountCode.toLowerCase().includes(search) ||
          referralCode.toLowerCase().includes(search)
        );
      });
    }
    return [...list].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
  }, [ordersQuery.data, statusFilter, search]);

  const totalOrdersPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safeOrdersPage = Math.min(page, totalOrdersPages);
  const pagedOrders = useMemo(
    () =>
      filtered.slice(
        (safeOrdersPage - 1) * pageSize,
        safeOrdersPage * pageSize,
      ),
    [filtered, safeOrdersPage, pageSize],
  );

  const updateMutation = useMutation({
    mutationFn: ({ orderId, status }: { orderId: string; status: OrderStatus }) =>
      updateOrderStatus(orderId, { status }),
    onSuccess: (_updated, vars) => {
      clearPending(vars.orderId);
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["storefront-orders"] });
      queryClient.invalidateQueries({ queryKey: ["storefront-order"] });
      toast.success("Order updated", {
        description: "The customer will be notified by email.",
      });
    },
    onError: (err, vars) => {
      clearPending(vars.orderId);
      toast.error("Could not update the order", {
        description: err.message,
      });
    },
  });

  const clearPending = (id: string) =>
    setPendingIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });

  const handleQuickStatus = (order: StorefrontOrder, status: OrderStatus) => {
    if (status === order.status) return;
    setPendingIds((prev) => new Set(prev).add(order.id));
    updateMutation.mutate({ orderId: order.id, status });
  };

  const handleOpenOrder = (order: StorefrontOrder) =>
    navigate(`/storefronts/${order.storefront_id}/orders/${order.id}`);

  const hasSearchOrFilter =
    statusFilter !== "all" || searchInput.trim().length > 0;
  const showEmptySearch =
    ordersQuery.data && ordersQuery.data.length > 0 && filtered.length === 0;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <FadeUp>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Orders</h1>
            <p className="mt-1 text-gray-600">Orders across all storefronts</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => ordersQuery.refetch()}
            disabled={ordersQuery.isFetching}
            className="hover:cursor-pointer"
            title="Refresh orders"
          >
            <RefreshCw
              className={`h-4 w-4 ${ordersQuery.isFetching ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
        </div>
      </FadeUp>

      {/* Stats */}
      <FadeUp delay={0.05}>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            icon={<ShoppingBag className="h-4 w-4" />}
            label="Total orders"
            value={counts.total}
            loading={ordersQuery.isLoading}
          />
          <StatCard
            icon={<Clock className="h-4 w-4" />}
            label="Awaiting payment"
            value={counts.byStatus.pending}
            loading={ordersQuery.isLoading}
          />
          <StatCard
            icon={<PackageCheck className="h-4 w-4" />}
            label="In progress"
            value={counts.byStatus.paid + counts.byStatus.processing}
            loading={ordersQuery.isLoading}
          />
          <StatCard
            icon={<CheckCircle2 className="h-4 w-4" />}
            label="Completed"
            value={counts.byStatus.completed}
            loading={ordersQuery.isLoading}
          />
        </div>
      </FadeUp>

      <FadeUp delay={0.1}>
        <Card className="ring-1 ring-black/5 shadow-sm">
          <div className="flex flex-col gap-4 border-b p-4 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by order number, customer or email…"
                className="h-10 pl-9"
                aria-label="Search orders"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select value={storefrontFilter} onValueChange={setStorefrontFilter}>
                <SelectTrigger className="h-10 w-full sm:w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white">
                  <SelectItem value="all">All storefronts</SelectItem>
                  {storefronts.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={paymentDomain} onValueChange={setPaymentDomain}>
                <SelectTrigger className="h-10 w-full sm:w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white">
                  {PAYMENT_DOMAINS.map((d) => (
                    <SelectItem key={d} value={d}>
                      {d === "all" ? "Test + Live" : d === "test" ? "Test only" : "Live only"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 border-b px-4 py-3">
            {FILTERS.map((f) => {
              const active = statusFilter === f;
              const label = f === "all" ? "All" : ORDER_STATUS_LABELS[f];
              const count = f === "all" ? counts.total : counts.byStatus[f as OrderStatus];
              return (
                <button
                  key={f}
                  onClick={() => setStatusFilter(f)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors hover:cursor-pointer ${
                    active
                      ? "border-gray-900 bg-gray-900 text-white"
                      : "border-gray-200 bg-white text-gray-600 hover:border-gray-300 hover:text-gray-900"
                  }`}
                >
                  {label}
                  <span
                    className={`rounded-full px-1.5 text-xs font-semibold ${
                      active ? "bg-white/20 text-white" : "bg-gray-100 text-gray-500"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
            {hasSearchOrFilter && (
              <button
                onClick={() => {
                  setStatusFilter("all");
                  setSearchInput("");
                  setSearch("");
                }}
                className="ml-1 inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-sm font-medium text-gray-500 hover:text-gray-900 hover:cursor-pointer"
              >
                <FilterX className="h-3.5 w-3.5" />
                Clear
              </button>
            )}
          </div>

          <CardContent className="p-0">
            {ordersQuery.isLoading ? (
              <OrdersSkeleton />
            ) : ordersQuery.isError ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <ReceiptText className="mb-4 h-10 w-10 text-red-400" />
                <p className="font-medium text-gray-800">Could not load orders</p>
                <p className="mt-1 text-sm text-gray-500">
                  {(ordersQuery.error as Error).message}
                </p>
                <Button
                  className="mt-4"
                  onClick={() => ordersQuery.refetch()}
                  variant="outline"
                >
                  <RefreshCw className="h-4 w-4" /> Try again
                </Button>
              </div>
            ) : showEmptySearch ? (
              <EmptyFiltered
                onClear={() => {
                  setStatusFilter("all");
                  setSearchInput("");
                  setSearch("");
                }}
              />
            ) : filtered.length === 0 ? (
              <EmptyOrders />
            ) : (
              <>
                {/* Desktop table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b">
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Order</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Customer</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Store</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Items</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Total</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Placed</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Status</th>
                        <th className="w-12 px-4 py-3" />
                      </tr>
                    </thead>
                    <tbody>
                      {pagedOrders.map((order, i) => (
                        <motion.tr
                          key={order.id}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: i * 0.02, type: "spring", damping: 30, stiffness: 400 }}
                          onClick={() => handleOpenOrder(order)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              handleOpenOrder(order);
                            }
                          }}
                          tabIndex={0}
                          className="cursor-pointer border-b transition-colors last:border-0 hover:bg-gray-50 focus-visible:bg-gray-50 focus-visible:outline-none"
                        >
                          <td className="px-4 py-4">
                            <div className="flex flex-col gap-1">
                              <span className="font-mono text-sm font-semibold">{order.order_number}</span>
                              {order.payment_domain === "test" && (
                                <span className="inline-flex w-fit items-center rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 ring-1 ring-amber-200">
                                  Test
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex items-center gap-3">
                              <Avatar
                                size="sm"
                                fallback={order.customer_name || order.customer_email || "?"}
                              />
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-gray-800">
                                  {order.customer_name || "Guest"}
                                </p>
                                <p className="truncate text-xs text-gray-500">
                                  {order.customer_email || "No email on file"}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-4 text-sm text-gray-600">
                            {order.storefront_name || "—"}
                          </td>
                          <td className="px-4 py-4 text-sm text-gray-600">
                            {(() => {
                              const n = order.items?.length || order.item_count || 0;
                              return `${n} ${n === 1 ? "item" : "items"}`;
                            })()}
                          </td>
                          <td className="px-4 py-4">
                            <div className="text-sm font-medium">
                              {formatMoney(order.total, order.currency)}
                            </div>
                            {(Number(order.discount_amount) > 0 ||
                              Boolean(order.discount_code) ||
                              Boolean(order.referral_code)) && (
                              <div className="mt-0.5 text-xs text-emerald-600">
                                {Number(order.discount_amount) > 0
                                  ? `-${formatMoney(order.discount_amount, order.currency)}`
                                  : "Promo"}
                                {order.discount_code || order.referral_code
                                  ? ` · ${order.discount_code || order.referral_code}`
                                  : ""}
                                {order.discount_type === "referral" || order.referral_code
                                  ? " (Referral)"
                                  : " (Coupon)"}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-4 text-sm text-gray-600">
                            <span className="block">{formatOrderDate(order.created_at)}</span>
                            <span className="block text-xs text-gray-400">
                              {formatOrderTime(order.created_at)}
                            </span>
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex items-center gap-1.5">
                              <OrderStatusBadge status={order.status} />
                              {canUpdate && (
                                <OrderStatusMenu
                                  status={order.status}
                                  frozen={isTerminal(order.status)}
                                  changing={pendingIds.has(order.id)}
                                  onSelect={(s) => handleQuickStatus(order, s)}
                                />
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-4 text-right">
                            <ChevronRight className="ml-auto h-4 w-4 text-gray-300" />
                          </td>
                        </motion.tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile cards */}
                <div className="divide-y md:hidden">
                  {pagedOrders.map((order) => (
                    <div
                      key={order.id}
                      onClick={() => handleOpenOrder(order)}
                      className="cursor-pointer p-4 transition-colors hover:bg-gray-50"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-semibold">{order.order_number}</span>
                          {order.payment_domain === "test" && (
                            <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 ring-1 ring-amber-200">
                              Test
                            </span>
                          )}
                        </div>
                        <OrderStatusBadge status={order.status} />
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <Avatar size="xs" fallback={order.customer_name || order.customer_email || "?"} />
                        <p className="truncate text-sm text-gray-700">
                          {order.customer_name || "Guest"}
                        </p>
                      </div>
                      <div className="mt-1 text-xs text-gray-500">
                        {order.storefront_name || "—"}
                      </div>
                      {(Number(order.discount_amount) > 0 ||
                        Boolean(order.discount_code) ||
                        Boolean(order.referral_code)) && (
                        <div className="mt-1 text-xs text-emerald-600">
                          {Number(order.discount_amount) > 0
                            ? `-${formatMoney(order.discount_amount, order.currency)}`
                            : "Promo"}
                          {order.discount_code || order.referral_code
                            ? ` · ${order.discount_code || order.referral_code}`
                            : ""}
                          {order.discount_type === "referral" || order.referral_code
                            ? " (Referral)"
                            : " (Coupon)"}
                        </div>
                      )}
                      <div className="mt-2 flex items-center justify-between text-sm">
                        <span className="text-gray-500">
                          {(() => {
                            const n = order.items?.length || order.item_count || 0;
                            return `${n} ${n === 1 ? "item" : "items"}`;
                          })()}{" "}
                          · {formatOrderDate(order.created_at)}
                        </span>
                        <span className="font-semibold">{formatMoney(order.total, order.currency)}</span>
                      </div>
                      <div className="mt-3 flex items-center justify-end">
                        {canUpdate ? (
                          <OrderStatusMenu
                            status={order.status}
                            frozen={isTerminal(order.status)}
                            changing={pendingIds.has(order.id)}
                            onSelect={(s) => handleQuickStatus(order, s)}
                          />
                        ) : (
                          <span className="text-xs font-medium text-gray-400">View details</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="px-4 pb-4">
                  <PaginationBar
                    page={safeOrdersPage}
                    pageSize={pageSize}
                    total={filtered.length}
                    onPageChange={setPage}
                    onPageSizeChange={setPageSize}
                  />
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </FadeUp>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  loading,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  loading?: boolean;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-gray-100 bg-white p-4 shadow-sm ring-1 ring-black/5">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gray-50 text-gray-600">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="truncate text-xs font-medium uppercase tracking-wide text-gray-400">{label}</p>
        {loading ? (
          <Skeleton className="mt-1 h-6 w-10" />
        ) : (
          <p className="text-2xl font-bold leading-none text-gray-900">{value}</p>
        )}
      </div>
    </div>
  );
}

function OrdersSkeleton() {
  return (
    <div className="space-y-1 p-2">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 rounded-lg px-3 py-4">
          <Skeleton className="h-5 w-24" />
          <div className="flex flex-1 items-center gap-3">
            <Skeleton className="h-9 w-9 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-32" />
              <Skeleton className="h-3 w-20" />
            </div>
          </div>
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-6 w-28 rounded-full" />
        </div>
      ))}
    </div>
  );
}

function EmptyFiltered({ onClear }: { onClear: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <Search className="mb-4 h-10 w-10 text-gray-300" />
      <p className="font-medium text-gray-800">No matching orders</p>
      <p className="mt-1 text-sm text-gray-500">
        Try a different search term or status filter.
      </p>
      <Button variant="outline" className="mt-4" onClick={onClear}>
        <FilterX className="h-4 w-4" /> Clear filters
      </Button>
    </div>
  );
}

function EmptyOrders() {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gray-50">
        <ReceiptText className="h-7 w-7 text-gray-300" />
      </div>
      <p className="font-medium text-gray-800">No orders yet</p>
      <p className="mt-1 max-w-xs text-sm text-gray-500">
        Orders placed on the storefront will appear here for fulfilment.
      </p>
    </div>
  );
}