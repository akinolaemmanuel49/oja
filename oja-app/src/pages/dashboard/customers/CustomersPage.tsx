import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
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
} from "@oja/ui";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Contact,
  FilterX,
  RefreshCw,
  Search,
  ShoppingBag,
  Wallet,
} from "lucide-react";
import { fetchCustomers } from "@/api/customers/fetchCustomers";
import { fetchStorefront } from "@/api/storefronts/fetchStorefront";
import { fetchStorefronts } from "@/api/storefronts/fetchStorefronts";
import type { CustomerManage } from "@/types/customer";
import { formatMoney } from "@/components/orders/orderStatus";
import { FadeUp } from "@oja/motion-design";
import { motion } from "motion/react";

const PAGE_SIZE = 25;

export default function CustomersPage() {
  const params = useParams<{ storeId: string }>();
  const lockedStoreId = params.storeId;

  const [storefrontFilter, setStorefrontFilter] = useState(
    lockedStoreId ?? "all",
  );
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    if (lockedStoreId) setStorefrontFilter(lockedStoreId);
  }, [lockedStoreId]);

  const { data: storefrontsData } = useQuery({
    queryKey: ["storefronts", 1, 100],
    queryFn: fetchStorefronts,
    enabled: !lockedStoreId,
  });

  const { data: storefront } = useQuery({
    queryKey: ["storefronts", lockedStoreId!],
    queryFn: fetchStorefront,
    enabled: !!lockedStoreId && !!storefrontFilter,
  });

  const storefronts = useMemo(
    () => storefrontsData?.data ?? [],
    [storefrontsData],
  );

  const customersQuery = useQuery({
    queryKey: ["customers", storefrontFilter, search, page],
    queryFn: fetchCustomers,
  });

  const customers = useMemo(
    () => customersQuery.data?.data ?? [],
    [customersQuery.data],
  );
  const total = customersQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const counts = useMemo(() => {
    const withOrders = customers.filter((c) => c.order_count > 0).length;
    const totalSpent = customers.reduce((sum, c) => sum + c.total_spent, 0);
    return { total, withOrders, totalSpent };
  }, [customers, total]);

  const rangeStart = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * PAGE_SIZE, total);

  const headerTitle = lockedStoreId ? storefront?.name : undefined;
  const subtitle = lockedStoreId
    ? "Customers of this storefront"
    : "Customers across all storefronts";

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <FadeUp>
        {lockedStoreId && (
          <button
            onClick={() => window.history.back()}
            className="mb-4 inline-flex items-center gap-1.5 text-sm text-gray-500 transition-colors hover:text-gray-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
        )}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              {headerTitle ?? "Customers"}
            </h1>
            <p className="mt-1 text-gray-600">{subtitle}</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => customersQuery.refetch()}
            disabled={customersQuery.isFetching}
            className="hover:cursor-pointer"
            title="Refresh customers"
          >
            <RefreshCw
              className={`h-4 w-4 ${customersQuery.isFetching ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
        </div>
      </FadeUp>

      {/* Stats */}
      <FadeUp delay={0.05}>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <StatCard
            icon={<Contact className="h-4 w-4" />}
            label="Total customers"
            value={counts.total}
            loading={customersQuery.isLoading}
          />
          <StatCard
            icon={<ShoppingBag className="h-4 w-4" />}
            label="Customers with orders"
            value={counts.withOrders}
            loading={customersQuery.isLoading}
          />
          <StatCard
            icon={<Wallet className="h-4 w-4" />}
            label="Spend (this page)"
            value={counts.totalSpent}
            money
            loading={customersQuery.isLoading}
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
                placeholder="Search by name or email…"
                className="h-10 pl-9"
                aria-label="Search customers"
              />
            </div>
            {!lockedStoreId && (
              <Select
                value={storefrontFilter}
                onValueChange={(v) => {
                  setStorefrontFilter(v);
                  setPage(1);
                }}
              >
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
            )}
          </div>

          <CardContent className="p-0">
            {customersQuery.isLoading ? (
              <CustomersSkeleton />
            ) : customersQuery.isError ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <Contact className="mb-4 h-10 w-10 text-red-400" />
                <p className="font-medium text-gray-800">Could not load customers</p>
                <p className="mt-1 text-sm text-gray-500">
                  {(customersQuery.error as Error).message}
                </p>
                <Button
                  className="mt-4"
                  onClick={() => customersQuery.refetch()}
                  variant="outline"
                >
                  <RefreshCw className="h-4 w-4" /> Try again
                </Button>
              </div>
            ) : customers.length === 0 ? (
              <EmptyCustomers
                searching={Boolean(searchInput.trim())}
                onClear={() => {
                  setSearchInput("");
                  setSearch("");
                }}
              />
            ) : (
              <>
                {/* Desktop table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b">
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Customer</th>
                        {!lockedStoreId && (
                          <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Store</th>
                        )}
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Orders</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Total spent</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Last order</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {customers.map((customer, i) => (
                        <motion.tr
                          key={customer.id}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: i * 0.02, type: "spring", damping: 30, stiffness: 400 }}
                          className="border-b transition-colors last:border-0 hover:bg-gray-50"
                        >
                          <td className="px-4 py-4">
                            <div className="flex items-center gap-3">
                              <Avatar
                                size="sm"
                                fallback={customerName(customer) || customer.email || "?"}
                              />
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-gray-800">
                                  {customerName(customer) || "—"}
                                </p>
                                <p className="truncate text-xs text-gray-500">
                                  {customer.email}
                                </p>
                              </div>
                            </div>
                          </td>
                          {!lockedStoreId && (
                            <td className="px-4 py-4 text-sm text-gray-600">
                              {customer.storefront_name || "—"}
                            </td>
                          )}
                          <td className="px-4 py-4 text-sm text-gray-600">
                            {customer.order_count}
                          </td>
                          <td className="px-4 py-4 text-sm font-medium">
                            {formatMoney(customer.total_spent, "NGN")}
                          </td>
                          <td className="px-4 py-4 text-sm text-gray-600">
                            {customer.last_order_at
                              ? new Date(customer.last_order_at).toLocaleDateString(undefined, {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                })
                              : "—"}
                          </td>
                          <td className="px-4 py-4">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                customer.is_active
                                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                                  : "bg-gray-100 text-gray-600 ring-1 ring-gray-200"
                              }`}
                            >
                              {customer.is_active ? "Active" : "Inactive"}
                            </span>
                          </td>
                        </motion.tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile cards */}
                <div className="divide-y md:hidden">
                  {customers.map((customer) => (
                    <div key={customer.id} className="p-4">
                      <div className="flex items-center gap-3">
                        <Avatar
                          size="sm"
                          fallback={customerName(customer) || customer.email || "?"}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-gray-800">
                            {customerName(customer) || "—"}
                          </p>
                          <p className="truncate text-xs text-gray-500">{customer.email}</p>
                        </div>
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                            customer.is_active
                              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                              : "bg-gray-100 text-gray-600 ring-1 ring-gray-200"
                          }`}
                        >
                          {customer.is_active ? "Active" : "Inactive"}
                        </span>
                      </div>
                      <div className="mt-3 flex items-center justify-between text-sm">
                        <span className="text-gray-500">
                          {customer.order_count}{" "}
                          {customer.order_count === 1 ? "order" : "orders"}
                          {!lockedStoreId && customer.storefront_name
                            ? ` · ${customer.storefront_name}`
                            : ""}
                        </span>
                        <span className="font-semibold">
                          {formatMoney(customer.total_spent, "NGN")}
                        </span>
                      </div>
                      {customer.last_order_at && (
                        <p className="mt-1 text-xs text-gray-400">
                          Last order{" "}
                          {new Date(customer.last_order_at).toLocaleDateString(undefined, {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-between gap-3 border-t px-4 py-3">
                    <p className="text-sm text-gray-500">
                      Showing{" "}
                      <span className="font-medium text-gray-700">
                        {rangeStart}–{rangeEnd}
                      </span>{" "}
                      of{" "}
                      <span className="font-medium text-gray-700">{total}</span>
                    </p>
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="hover:cursor-pointer"
                      >
                        <ChevronLeft className="h-4 w-4" />
                        Prev
                      </Button>
                      <span className="px-2 text-sm text-gray-500">
                        {page} / {totalPages}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={page >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        className="hover:cursor-pointer"
                      >
                        Next
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </FadeUp>
    </div>
  );
}

function customerName(customer: CustomerManage): string {
  return [customer.first_name, customer.last_name].filter(Boolean).join(" ");
}

function StatCard({
  icon,
  label,
  value,
  loading,
  money,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  loading?: boolean;
  money?: boolean;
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
          <p className="text-2xl font-bold leading-none text-gray-900">
            {money ? formatMoney(value, "NGN") : value}
          </p>
        )}
      </div>
    </div>
  );
}

function CustomersSkeleton() {
  return (
    <div className="space-y-1 p-2">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 rounded-lg px-3 py-4">
          <Skeleton className="h-9 w-9 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-40" />
            <Skeleton className="h-3 w-24" />
          </div>
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-4 w-20" />
        </div>
      ))}
    </div>
  );
}

function EmptyCustomers({
  searching,
  onClear,
}: {
  searching: boolean;
  onClear: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gray-50">
        <Contact className="h-7 w-7 text-gray-300" />
      </div>
      {searching ? (
        <>
          <p className="font-medium text-gray-800">No matching customers</p>
          <p className="mt-1 text-sm text-gray-500">Try a different name or email.</p>
          <Button variant="outline" className="mt-4" onClick={onClear}>
            <FilterX className="h-4 w-4" /> Clear search
          </Button>
        </>
      ) : (
        <>
          <p className="font-medium text-gray-800">No customers yet</p>
          <p className="mt-1 max-w-xs text-sm text-gray-500">
            Customers who sign in on the storefront will appear here.
          </p>
        </>
      )}
    </div>
  );
}