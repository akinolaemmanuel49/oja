import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  CreditCard,
  LayoutDashboard,
  LifeBuoy,
  Loader2,
  LogOut,
  Search,
  Send,
  Shield,
  SlidersHorizontal,
  Store,
  Users,
  X,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Switch,
  Textarea,
  toast,
} from "@oja/ui";
import {
  adminLogin,
  adminLogout,
  fetchAdminCustomerOrders,
  fetchAdminCustomers,
  fetchAdminFeatures,
  fetchAdminMe,
  fetchAdminOverview,
  fetchAdminPlans,
  fetchAdminPlatformTicketDetail,
  fetchAdminPlatformTickets,
  fetchAdminStorefronts,
  fetchAdminTenants,
  replyAdminPlatformTicket,
  updateAdminFeature,
  updateAdminPlan,
  updateAdminPlatformTicketStatus,
  updateAdminStorefront,
  updateAdminTenant,
  type AdminFeatureFlag,
  type AdminPlan,
  type AdminTenant,
} from "./api/admin";

type Section =
  | "overview"
  | "features"
  | "plans"
  | "tenants"
  | "storefronts"
  | "customers"
  | "support";

function money(val: number, currency = "NGN") {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(val || 0);
}

function LoginPage({ onSuccess }: { onSuccess: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await adminLogin(email, password);
      onSuccess();
    } catch {
      setError("Invalid platform admin credentials");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-50 px-4">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader>
          <div className="flex items-center gap-2.5 mb-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-950 text-sm font-bold text-white">
              ọ
            </span>
            <span className="font-bold text-lg">ọjà Platform Admin</span>
          </div>
          <CardTitle>Sign in</CardTitle>
          <CardDescription>
            Internal control plane for features, plans, tenants, and cross-store orders.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            {error && (
              <div className="rounded-md bg-red-50 p-3 text-xs text-red-700">
                {error}
              </div>
            )}
            <div className="space-y-1.5">
              <Label>Admin Email</Label>
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@oja.ng"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Password</Label>
              <Input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Signing in..." : "Sign in to Platform Admin"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function OverviewView() {
  const { data, isLoading } = useQuery({
    queryKey: ["admin-overview"],
    queryFn: fetchAdminOverview,
  });

  if (isLoading || !data) {
    return (
      <div className="flex h-48 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-zinc-400" />
      </div>
    );
  }

  const cards = [
    { label: "Total Tenants", value: data.total_tenants, sub: `${data.suspended_tenants} suspended` },
    { label: "Active Storefronts", value: data.active_storefronts, sub: `${data.total_storefronts} total` },
    { label: "Paid GMV", value: money(data.paid_gmv), sub: `${data.total_orders} total orders` },
    { label: "ọjà Shopper Accounts", value: data.platform_customers, sub: `${data.open_platform_tickets} open platform tickets` },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Platform Overview</h1>
        <p className="text-sm text-zinc-500">Live operational health across all tenants and storefronts.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Card key={c.label}>
            <CardHeader className="pb-2">
              <CardDescription>{c.label}</CardDescription>
              <CardTitle className="text-2xl tabular-nums">{c.value}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-zinc-500">{c.sub}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function FeatureFlagsView() {
  const qc = useQueryClient();
  const { data = [], isLoading } = useQuery({
    queryKey: ["admin-features"],
    queryFn: fetchAdminFeatures,
  });

  const mutation = useMutation({
    mutationFn: ({ code, enabled }: { code: string; enabled: boolean }) =>
      updateAdminFeature(code, enabled),
    onSuccess: (updated) => {
      void qc.invalidateQueries({ queryKey: ["admin-features"] });
      toast.success(
        `${updated.label} ${updated.is_globally_enabled ? "enabled" : "disabled"} globally`,
      );
    },
  });

  if (isLoading) {
    return (
      <div className="flex h-48 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-zinc-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Global Feature Kill-Switches</h1>
        <p className="text-sm text-zinc-500">
          Turn off any feature platform-wide immediately (overrides all plans and tenant overrides).
        </p>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {data.map((feat: AdminFeatureFlag) => (
          <Card key={feat.code}>
            <CardContent className="flex items-start justify-between gap-4 py-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm">{feat.label}</span>
                  <Badge variant="outline" className="text-[10px] capitalize">
                    min: {feat.min_plan}
                  </Badge>
                </div>
                <p className="text-xs text-zinc-500">{feat.description}</p>
                <p className="font-mono text-[11px] text-zinc-400">{feat.code}</p>
              </div>
              <Switch
                checked={feat.is_globally_enabled}
                disabled={mutation.isPending}
                onCheckedChange={(checked) =>
                  mutation.mutate({ code: feat.code, enabled: checked })
                }
              />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function PlanEditorCard({
  plan,
  onSave,
  saving,
}: {
  plan: AdminPlan;
  onSave: (payload: Partial<AdminPlan>) => void;
  saving: boolean;
}) {
  const [name, setName] = useState(plan.name);
  const [monthly, setMonthly] = useState(String(plan.price_monthly_kobo / 100));
  const [yearly, setYearly] = useState(String(plan.price_yearly_kobo / 100));
  const [maxSf, setMaxSf] = useState(String(plan.max_storefronts));
  const [maxProd, setMaxProd] = useState(String(plan.max_products));
  const [maxTeam, setMaxTeam] = useState(String(plan.max_team_members));
  const [feeBps, setFeeBps] = useState(String(plan.platform_fee_bps));
  const [active, setActive] = useState(plan.is_active);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <div>
          <CardTitle className="text-base capitalize">{plan.code}</CardTitle>
          <CardDescription>{plan.description}</CardDescription>
        </div>
        <Switch checked={active} onCheckedChange={setActive} />
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        <div className="space-y-1">
          <Label className="text-xs">Display Name</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} className="h-8 text-xs" />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label className="text-xs">Monthly (NGN)</Label>
            <Input type="number" value={monthly} onChange={(e) => setMonthly(e.target.value)} className="h-8 text-xs" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Yearly (NGN)</Label>
            <Input type="number" value={yearly} onChange={(e) => setYearly(e.target.value)} className="h-8 text-xs" />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="space-y-1">
            <Label className="text-[11px]">Max Stores (-1=∞)</Label>
            <Input type="number" value={maxSf} onChange={(e) => setMaxSf(e.target.value)} className="h-8 text-xs" />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Max Products</Label>
            <Input type="number" value={maxProd} onChange={(e) => setMaxProd(e.target.value)} className="h-8 text-xs" />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Max Team</Label>
            <Input type="number" value={maxTeam} onChange={(e) => setMaxTeam(e.target.value)} className="h-8 text-xs" />
          </div>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Platform Fee (bps, 100 = 1%)</Label>
          <Input type="number" value={feeBps} onChange={(e) => setFeeBps(e.target.value)} className="h-8 text-xs" />
        </div>
        <Button
          size="sm"
          className="w-full"
          disabled={saving}
          onClick={() =>
            onSave({
              name,
              price_monthly_kobo: Math.round(Number(monthly) * 100),
              price_yearly_kobo: Math.round(Number(yearly) * 100),
              max_storefronts: Number(maxSf),
              max_products: Number(maxProd),
              max_team_members: Number(maxTeam),
              platform_fee_bps: Number(feeBps),
              is_active: active,
            })
          }
        >
          Save {plan.code} plan
        </Button>
      </CardContent>
    </Card>
  );
}

function PlansView() {
  const qc = useQueryClient();
  const { data = [], isLoading } = useQuery({
    queryKey: ["admin-plans"],
    queryFn: fetchAdminPlans,
  });

  const mutation = useMutation({
    mutationFn: ({ code, payload }: { code: string; payload: Partial<AdminPlan> }) =>
      updateAdminPlan(code, payload),
    onSuccess: (updated) => {
      void qc.invalidateQueries({ queryKey: ["admin-plans"] });
      toast.success(`Updated ${updated.name} plan`);
    },
  });

  if (isLoading) {
    return (
      <div className="flex h-48 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-zinc-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Subscription Plans</h1>
        <p className="text-sm text-zinc-500">
          Modify pricing, resource quotas, and platform transaction fees in real time.
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {data.map((plan) => (
          <PlanEditorCard
            key={plan.code}
            plan={plan}
            saving={mutation.isPending}
            onSave={(payload) => mutation.mutate({ code: plan.code, payload })}
          />
        ))}
      </div>
    </div>
  );
}

function TenantsView() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [editingTenant, setEditingTenant] = useState<AdminTenant | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["admin-tenants", search, page],
    queryFn: () => fetchAdminTenants({ search, page, page_size: 20 }),
  });

  const { data: features = [] } = useQuery({
    queryKey: ["admin-features"],
    queryFn: fetchAdminFeatures,
  });

  const mutation = useMutation({
    mutationFn: ({
      tenantId,
      payload,
    }: {
      tenantId: string;
      payload: {
        is_suspended?: boolean;
        plan_code?: string;
        subscription_status?: string;
        feature_overrides?: Record<string, boolean | null>;
      };
    }) => updateAdminTenant(tenantId, payload),
    onSuccess: (updated) => {
      void qc.invalidateQueries({ queryKey: ["admin-tenants"] });
      setEditingTenant(updated);
      toast.success(`Updated ${updated.name}`);
    },
  });

  const items = data?.items ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Tenants &amp; Overrides</h1>
          <p className="text-sm text-zinc-500">
            Override tenant plans, suspend accounts, or toggle per-tenant features.
          </p>
        </div>
        <div className="relative w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search tenants..."
            className="pl-9 bg-white"
          />
        </div>
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          {isLoading ? (
            <div className="flex h-40 items-center justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase text-zinc-500">
                  <th className="px-4 py-3">Tenant</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Usage (Stores / Products / Team)</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((t) => (
                  <tr key={t.id} className="border-b last:border-0">
                    <td className="px-4 py-3 font-medium">{t.name}</td>
                    <td className="px-4 py-3 capitalize">
                      {t.plan_name}{" "}
                      <span className="text-xs text-zinc-400">({t.subscription_status})</span>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-xs text-zinc-600">
                      {t.storefronts_count} / {t.products_count} / {t.team_members_count}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={t.is_suspended ? "warning" : "outline"}>
                        {t.is_suspended ? "Suspended" : "Active"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => setEditingTenant(t)}
                      >
                        Manage
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {editingTenant && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setEditingTenant(null)}
        >
          <Card
            className="w-full max-w-lg max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>{editingTenant.name}</CardTitle>
                <CardDescription>Plan, suspension &amp; feature overrides</CardDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setEditingTenant(null)}>
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div className="flex items-center justify-between rounded-md border p-3">
                <div>
                  <div className="font-semibold">Suspend Tenant</div>
                  <div className="text-zinc-500">Flag tenant account as suspended</div>
                </div>
                <Switch
                  checked={editingTenant.is_suspended}
                  onCheckedChange={(v) =>
                    mutation.mutate({
                      tenantId: editingTenant.id,
                      payload: { is_suspended: v },
                    })
                  }
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs">Assign Plan</Label>
                  <select
                    value={editingTenant.plan_code}
                    onChange={(e) =>
                      mutation.mutate({
                        tenantId: editingTenant.id,
                        payload: { plan_code: e.target.value, subscription_status: "active" },
                      })
                    }
                    className="h-8 w-full rounded border bg-white px-2 text-xs"
                  >
                    <option value="free">Free</option>
                    <option value="growth">Growth</option>
                    <option value="enterprise">Enterprise</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Subscription Status</Label>
                  <select
                    value={editingTenant.subscription_status}
                    onChange={(e) =>
                      mutation.mutate({
                        tenantId: editingTenant.id,
                        payload: { subscription_status: e.target.value },
                      })
                    }
                    className="h-8 w-full rounded border bg-white px-2 text-xs"
                  >
                    <option value="active">active</option>
                    <option value="trialing">trialing</option>
                    <option value="past_due">past_due</option>
                    <option value="canceled">canceled</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t">
                <Label className="text-xs font-semibold">Per-Tenant Feature Overrides</Label>
                {features.map((f) => {
                  const current = editingTenant.feature_overrides[f.code];
                  return (
                    <div
                      key={f.code}
                      className="flex items-center justify-between rounded border px-2.5 py-2"
                    >
                      <span className="font-medium">{f.label}</span>
                      <select
                        value={
                          current === true
                            ? "allow"
                            : current === false
                              ? "deny"
                              : "default"
                        }
                        onChange={(e) => {
                          const val =
                            e.target.value === "allow"
                              ? true
                              : e.target.value === "deny"
                                ? false
                                : null;
                          mutation.mutate({
                            tenantId: editingTenant.id,
                            payload: { feature_overrides: { [f.code]: val } },
                          });
                        }}
                        className="h-7 rounded border bg-white px-2 text-xs"
                      >
                        <option value="default">Plan default</option>
                        <option value="allow">Force allow</option>
                        <option value="deny">Force disable</option>
                      </select>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

function StorefrontsView() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const { data, isLoading } = useQuery({
    queryKey: ["admin-storefronts", search],
    queryFn: () => fetchAdminStorefronts({ search, page: 1, page_size: 50 }),
  });

  const mutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "active" | "inactive" | "pending" }) =>
      updateAdminStorefront(id, status),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-storefronts"] });
      toast.success("Storefront status updated");
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Storefronts Directory</h1>
          <p className="text-sm text-zinc-500">All storefronts across all tenants.</p>
        </div>
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search storefronts..."
          className="w-64 bg-white"
        />
      </div>
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          {isLoading ? (
            <div className="flex h-40 items-center justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase text-zinc-500">
                  <th className="px-4 py-3">Storefront</th>
                  <th className="px-4 py-3">Tenant</th>
                  <th className="px-4 py-3">Slug</th>
                  <th className="px-4 py-3">Orders</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {(data?.items ?? []).map((sf) => (
                  <tr key={sf.id} className="border-b last:border-0">
                    <td className="px-4 py-3 font-medium">{sf.name}</td>
                    <td className="px-4 py-3 text-zinc-500">{sf.tenant_name}</td>
                    <td className="px-4 py-3 font-mono text-xs">{sf.slug}</td>
                    <td className="px-4 py-3 tabular-nums">{sf.orders_count}</td>
                    <td className="px-4 py-3">
                      <select
                        value={sf.status}
                        onChange={(e) =>
                          mutation.mutate({
                            id: sf.id,
                            status: e.target.value as "active" | "inactive" | "pending",
                          })
                        }
                        className="h-8 rounded border bg-white px-2 text-xs"
                      >
                        <option value="active">active</option>
                        <option value="inactive">inactive</option>
                        <option value="pending">pending</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function CustomersView() {
  const [search, setSearch] = useState("");
  const [selectedEmail, setSelectedEmail] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["admin-customers", search],
    queryFn: () => fetchAdminCustomers({ search, page: 1, page_size: 50 }),
  });

  const ordersQuery = useQuery({
    queryKey: ["admin-customer-orders", selectedEmail],
    queryFn: () => fetchAdminCustomerOrders(selectedEmail!),
    enabled: Boolean(selectedEmail),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Cross-Store Customers &amp; Orders
          </h1>
          <p className="text-sm text-zinc-500">
            Track every order across all stores for any email — including anonymous/guest checkouts.
          </p>
        </div>
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search customer email..."
          className="w-64 bg-white"
        />
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          {isLoading ? (
            <div className="flex h-40 items-center justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase text-zinc-500">
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Account</th>
                  <th className="px-4 py-3">Stores</th>
                  <th className="px-4 py-3">Orders</th>
                  <th className="px-4 py-3">Total Spent</th>
                  <th className="px-4 py-3 text-right">History</th>
                </tr>
              </thead>
              <tbody>
                {(data?.items ?? []).map((c) => (
                  <tr key={c.email} className="border-b last:border-0">
                    <td className="px-4 py-3 font-medium">{c.email}</td>
                    <td className="px-4 py-3">
                      <Badge variant={c.has_oja_account ? "default" : "outline"}>
                        {c.has_oja_account ? "ọjà Account" : "Guest only"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 tabular-nums">{c.storefronts_count}</td>
                    <td className="px-4 py-3 tabular-nums">{c.orders_count}</td>
                    <td className="px-4 py-3 font-semibold">{money(c.total_spent)}</td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => setSelectedEmail(c.email)}
                      >
                        View all orders
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {selectedEmail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setSelectedEmail(null)}
        >
          <Card
            className="w-full max-w-2xl max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">{selectedEmail}</CardTitle>
                <CardDescription>All orders across all ọjà storefronts</CardDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setSelectedEmail(null)}>
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {ordersQuery.isLoading ? (
                <div className="flex h-32 items-center justify-center">
                  <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />
                </div>
              ) : (ordersQuery.data ?? []).length === 0 ? (
                <p className="text-sm text-zinc-500">No orders found.</p>
              ) : (
                (ordersQuery.data ?? []).map((o) => (
                  <div key={o.id} className="rounded-lg border p-3 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold">{o.order_number}</span>
                        <Badge variant="outline">{o.storefront_name}</Badge>
                        {o.is_guest_order && (
                          <Badge variant="warning">Anonymous / Guest</Badge>
                        )}
                      </div>
                      <Badge variant={o.status === "paid" || o.status === "completed" ? "default" : "outline"}>
                        {o.status}
                      </Badge>
                    </div>
                    <div className="space-y-1 text-zinc-600">
                      {o.items.map((it) => (
                        <div key={it.id} className="flex justify-between">
                          <span>
                            {it.quantity}× {it.product_name}
                            {it.variant_label ? ` (${it.variant_label})` : ""}
                          </span>
                          <span className="font-medium">{money(it.subtotal, o.currency)}</span>
                        </div>
                      ))}
                    </div>
                    <div className="flex justify-between border-t pt-2 font-semibold">
                      <span className="text-zinc-400">
                        {new Date(o.created_at).toLocaleString()}
                      </span>
                      <span>Total: {money(o.total, o.currency)}</span>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

function PlatformSupportView() {
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState("");

  const listQuery = useQuery({
    queryKey: ["admin-support-tickets"],
    queryFn: () => fetchAdminPlatformTickets(),
  });
  const tickets = listQuery.data?.items ?? [];
  const activeId = selectedId ?? tickets[0]?.id ?? null;

  const detailQuery = useQuery({
    queryKey: ["admin-support-ticket", activeId],
    queryFn: () => fetchAdminPlatformTicketDetail(activeId!),
    enabled: Boolean(activeId),
  });

  const replyMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: string }) =>
      replyAdminPlatformTicket(id, body),
    onSuccess: () => {
      setReplyBody("");
      void qc.invalidateQueries({ queryKey: ["admin-support-ticket", activeId] });
      void qc.invalidateQueries({ queryKey: ["admin-support-tickets"] });
      toast.success("Reply sent to merchant");
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: "open" | "in_progress" | "resolved" | "closed";
    }) => updateAdminPlatformTicketStatus(id, status),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-support-ticket", activeId] });
      void qc.invalidateQueries({ queryKey: ["admin-support-tickets"] });
    },
  });

  const detail = detailQuery.data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Platform Support Inbox</h1>
        <p className="text-sm text-zinc-500">
          Merchant tickets submitted from their dashboard Support page.
        </p>
      </div>

      {tickets.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-zinc-500">
            No merchant platform support tickets yet.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <CardContent className="divide-y p-0">
              {tickets.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedId(t.id)}
                  className={`w-full px-4 py-3 text-left ${
                    t.id === activeId ? "bg-blue-50/70" : "hover:bg-zinc-50"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-zinc-500">{t.ticket_number}</span>
                    <Badge variant={t.status === "open" ? "warning" : "outline"}>
                      {t.status}
                    </Badge>
                  </div>
                  <div className="mt-1 font-semibold text-sm truncate">{t.subject}</div>
                  <div className="text-xs text-zinc-500 truncate">
                    {t.tenant_name || t.customer_email}
                  </div>
                </button>
              ))}
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            {detail ? (
              <>
                <CardHeader className="flex flex-row items-start justify-between border-b">
                  <div>
                    <CardTitle className="text-base">{detail.subject}</CardTitle>
                    <CardDescription>
                      {detail.tenant_name} · {detail.customer_email}
                    </CardDescription>
                  </div>
                  <select
                    value={detail.status}
                    onChange={(e) =>
                      statusMutation.mutate({
                        id: detail.id,
                        status: e.target.value as "open" | "in_progress" | "resolved" | "closed",
                      })
                    }
                    className="h-8 rounded border bg-white px-2 text-xs"
                  >
                    <option value="open">open</option>
                    <option value="in_progress">in_progress</option>
                    <option value="resolved">resolved</option>
                    <option value="closed">closed</option>
                  </select>
                </CardHeader>
                <CardContent className="space-y-4 pt-4">
                  <div className="max-h-80 space-y-2.5 overflow-y-auto">
                    {detail.messages.map((m) => {
                      const isAdmin = m.sender_type === "merchant";
                      return (
                        <div
                          key={m.id}
                          className={`rounded-lg p-3 text-sm ${
                            isAdmin ? "ml-8 bg-zinc-900 text-white" : "mr-8 bg-zinc-100"
                          }`}
                        >
                          <div className="text-[11px] opacity-70 mb-1">
                            {m.sender_name || (isAdmin ? "Platform Admin" : "Merchant")}
                          </div>
                          <p className="whitespace-pre-wrap">{m.body}</p>
                        </div>
                      );
                    })}
                  </div>
                  <form
                    className="flex gap-2 border-t pt-3"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!replyBody.trim()) return;
                      replyMutation.mutate({ id: detail.id, body: replyBody.trim() });
                    }}
                  >
                    <Textarea
                      rows={2}
                      value={replyBody}
                      onChange={(e) => setReplyBody(e.target.value)}
                      placeholder="Reply to merchant..."
                    />
                    <Button type="submit" disabled={!replyBody.trim() || replyMutation.isPending}>
                      <Send className="h-4 w-4" />
                    </Button>
                  </form>
                </CardContent>
              </>
            ) : null}
          </Card>
        </div>
      )}
    </div>
  );
}

const NAV_ITEMS: { id: Section; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "features", label: "Feature Flags", icon: SlidersHorizontal },
  { id: "plans", label: "Plans", icon: CreditCard },
  { id: "tenants", label: "Tenants", icon: Building2 },
  { id: "storefronts", label: "Storefronts", icon: Store },
  { id: "customers", label: "Customers & Orders", icon: Users },
  { id: "support", label: "Platform Support", icon: LifeBuoy },
];

export default function App() {
  const qc = useQueryClient();
  const [section, setSection] = useState<Section>("overview");

  const meQuery = useQuery({
    queryKey: ["admin-me"],
    queryFn: fetchAdminMe,
    retry: false,
  });

  if (meQuery.isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-zinc-400" />
      </div>
    );
  }

  if (!meQuery.data) {
    return <LoginPage onSuccess={() => void qc.invalidateQueries({ queryKey: ["admin-me"] })} />;
  }

  return (
    <div className="min-h-screen flex bg-zinc-50 text-zinc-950">
      <aside className="w-60 shrink-0 border-r bg-white flex flex-col justify-between p-4">
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 px-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-950 text-sm font-bold text-white">
              ọ
            </span>
            <div>
              <div className="text-sm font-bold">ọjà Admin</div>
              <div className="text-[11px] text-zinc-400 flex items-center gap-1">
                <Shield className="h-3 w-3" /> Control Plane
              </div>
            </div>
          </div>

          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "bg-zinc-950 text-white"
                      : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t pt-3 space-y-2">
          <div className="px-2 text-xs text-zinc-500 truncate">{meQuery.data.email}</div>
          <Button
            variant="outline"
            size="sm"
            className="w-full justify-start gap-2"
            onClick={async () => {
              await adminLogout();
              qc.setQueryData(["admin-me"], null);
            }}
          >
            <LogOut className="h-3.5 w-3.5" /> Sign out
          </Button>
        </div>
      </aside>

      <main className="flex-1 p-6 sm:p-8 overflow-y-auto">
        {section === "overview" && <OverviewView />}
        {section === "features" && <FeatureFlagsView />}
        {section === "plans" && <PlansView />}
        {section === "tenants" && <TenantsView />}
        {section === "storefronts" && <StorefrontsView />}
        {section === "customers" && <CustomersView />}
        {section === "support" && <PlatformSupportView />}
      </main>
    </div>
  );
}
