import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Building2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  LayoutDashboard,
  LifeBuoy,
  Loader2,
  LogOut,
  PanelLeft,
  Search,
  Send,
  Shield,
  ShoppingBag,
  SlidersHorizontal,
  Store,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CommandPalette,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Input,
  Label,
  PageHeader,
  Skeleton,
  StatCard,
  Switch,
  Textarea,
  toast,
  type CommandPaletteItem,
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

const NAV_GROUPS: Array<{
  heading: string;
  items: Array<{ id: Section; label: string; icon: typeof LayoutDashboard }>;
}> = [
  {
    heading: "Overview",
    items: [{ id: "overview", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    heading: "Controls",
    items: [
      { id: "features", label: "Feature Flags", icon: SlidersHorizontal },
      { id: "plans", label: "Plans & Pricing", icon: CreditCard },
    ],
  },
  {
    heading: "Operations",
    items: [
      { id: "tenants", label: "Tenants", icon: Building2 },
      { id: "storefronts", label: "Storefronts", icon: Store },
      { id: "customers", label: "Customers & Orders", icon: Users },
      { id: "support", label: "Platform Support", icon: LifeBuoy },
    ],
  },
];

const SECTION_TITLES: Record<Section, string> = {
  overview: "Dashboard",
  features: "Feature Flags",
  plans: "Plans & Pricing",
  tenants: "Tenants",
  storefronts: "Storefronts",
  customers: "Customers & Orders",
  support: "Platform Support",
};

function money(val: number, currency = "NGN") {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(val || 0);
}

function AdminPagination({
  page,
  pageSize,
  total,
  onPageChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (next: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= 0) return null;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);

  return (
    <div className="flex items-center justify-between border-t border-border/70 px-4 py-3 text-xs text-muted-foreground">
      <span className="tabular-nums">
        Showing <strong className="text-foreground">{start}</strong>–
        <strong className="text-foreground">{end}</strong> of{" "}
        <strong className="text-foreground">{total}</strong>
      </span>
      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="xs"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </Button>
        <span className="px-2 tabular-nums font-medium text-foreground">
          {page} / {totalPages}
        </span>
        <Button
          type="button"
          variant="outline"
          size="xs"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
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
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-50 px-4">
      <div className="absolute inset-0 -z-10">
        <div className="absolute -top-1/2 -left-1/2 h-full w-full rounded-full bg-blue-100/60 blur-3xl animate-aurora" />
        <div
          className="absolute -bottom-1/2 -right-1/2 h-full w-full rounded-full bg-purple-100/60 blur-3xl animate-aurora"
          style={{ animationDelay: "4s" }}
        />
      </div>

      <div className="w-full max-w-md">
        <Card className="border-0 shadow-xl ring-1 ring-black/5">
          <CardHeader className="space-y-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gray-900 text-sm font-bold text-white shadow-xs">
                ọ
              </span>
              <span className="text-sm font-semibold tracking-tight text-foreground">
                ọjà Platform Admin
              </span>
            </div>
            <CardTitle className="text-2xl pt-1">Welcome back</CardTitle>
            <CardDescription>
              Sign in to manage features, plans, tenants, and cross-store orders.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
              {error && (
                <div className="flex items-center gap-2 rounded-md bg-destructive/15 p-3 text-sm text-destructive">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="admin-email">Email</Label>
                <Input
                  id="admin-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@oja.ng"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="admin-password">Password</Label>
                <Input
                  id="admin-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>
              <Button type="submit" variant="primary" className="w-full" disabled={loading}>
                {loading ? "Signing in..." : "Sign in"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function OverviewView({ onNavigate }: { onNavigate: (s: Section) => void }) {
  const { data, isLoading } = useQuery({
    queryKey: ["admin-overview"],
    queryFn: fetchAdminOverview,
  });

  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Platform Overview"
          description="Real-time operational health across all tenants and storefronts."
        />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-28 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Platform Overview"
        description="Real-time operational health across all tenants, storefronts, and shoppers."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Tenants"
          value={data.total_tenants}
          subtitle={`${data.suspended_tenants} suspended`}
          icon={<Building2 className="h-4 w-4" />}
          onClick={() => onNavigate("tenants")}
        />
        <StatCard
          label="Active Storefronts"
          value={data.active_storefronts}
          subtitle={`${data.total_storefronts} total`}
          icon={<Store className="h-4 w-4" />}
          onClick={() => onNavigate("storefronts")}
        />
        <StatCard
          label="Paid GMV"
          value={money(data.paid_gmv)}
          subtitle={`${data.total_orders} total orders`}
          icon={<TrendingUp className="h-4 w-4" />}
          onClick={() => onNavigate("customers")}
        />
        <StatCard
          label="ọjà Shopper Accounts"
          value={data.platform_customers}
          subtitle={`${data.open_platform_tickets} open platform tickets`}
          icon={<ShoppingBag className="h-4 w-4" />}
          onClick={() => onNavigate("support")}
        />
      </div>

      <Card className="border-border/80 ring-1 ring-black/5 shadow-sm">
        <CardHeader>
          <CardTitle>Quick Controls</CardTitle>
          <CardDescription>
            Jump directly to platform-wide controls or press{" "}
            <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium">
              ⌘K
            </kbd>{" "}
            anytime.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              s: "features" as Section,
              title: "Global Feature Kill-Switches",
              desc: "Enable or disable features across the entire platform",
              icon: SlidersHorizontal,
            },
            {
              s: "plans" as Section,
              title: "Subscription Plans",
              desc: "Edit tier pricing, resource quotas, and platform fees",
              icon: CreditCard,
            },
            {
              s: "tenants" as Section,
              title: "Tenants & Overrides",
              desc: "Override tenant plans, suspend accounts, or grant features",
              icon: Building2,
            },
            {
              s: "customers" as Section,
              title: "Cross-Store Orders",
              desc: "Inspect all shopper and guest orders across every store",
              icon: Users,
            },
            {
              s: "support" as Section,
              title: "Platform Support Inbox",
              desc: "Respond to merchant-to-platform support tickets",
              icon: LifeBuoy,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.s}
                type="button"
                onClick={() => onNavigate(item.s)}
                className="group flex items-start gap-3 rounded-lg border border-border/80 bg-background p-4 text-left transition-all hover:border-gray-300 hover:shadow-xs"
              >
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/40">
                  <Icon className="h-4 w-4 text-gray-700" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-foreground">{item.title}</div>
                  <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">
                    {item.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}

const PLAN_ORDER: Record<string, number> = {
  free: 0,
  growth: 1,
  enterprise: 2,
};

function FeatureFlagCard({
  feat,
  tenants,
  saving,
  onSave,
}: {
  feat: AdminFeatureFlag;
  tenants: AdminTenant[];
  saving: boolean;
  onSave: (payload: {
    is_globally_enabled?: boolean;
    is_beta?: boolean;
    beta_plan_code?: "free" | "growth" | "enterprise" | null;
    beta_tenant_ids?: string[];
  }) => void;
}) {
  const [isBeta, setIsBeta] = useState(feat.is_beta);
  const [betaPlan, setBetaPlan] = useState<"free" | "growth" | "enterprise">(
    (feat.beta_plan_code as "free" | "growth" | "enterprise") ||
      (feat.min_plan as "free" | "growth" | "enterprise") ||
      "growth",
  );
  const [selectedTenants, setSelectedTenants] = useState<string[]>(
    feat.beta_tenant_ids ?? [],
  );

  const qualifyingTenants = tenants.filter((t) => {
    const tRank = PLAN_ORDER[t.plan_code] ?? 0;
    const reqRank = PLAN_ORDER[betaPlan] ?? 0;
    return tRank >= reqRank && (t.subscription_status === "active" || t.subscription_status === "trialing");
  });

  const toggleTenant = (tid: string) => {
    setSelectedTenants((prev) =>
      prev.includes(tid) ? prev.filter((id) => id !== tid) : [...prev, tid],
    );
  };

  return (
    <Card className="ring-1 ring-black/5 shadow-sm">
      <CardContent className="space-y-4 py-4">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-sm">{feat.label}</span>
              <Badge variant="outline" className="text-[10px] capitalize">
                min: {feat.min_plan}
              </Badge>
              <Badge
                variant={feat.is_globally_enabled ? "outline" : "warning"}
                className="text-[10px]"
              >
                {feat.is_globally_enabled ? "Active" : "Disabled"}
              </Badge>
              {feat.is_beta && (
                <Badge variant="secondary" className="text-[10px]">
                  Beta · {feat.beta_plan_code}
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground">{feat.description}</p>
            <p className="font-mono text-[11px] text-muted-foreground/70">{feat.code}</p>
          </div>
          <Switch
            checked={feat.is_globally_enabled}
            disabled={saving}
            onCheckedChange={(checked) =>
              onSave({ is_globally_enabled: checked })
            }
          />
        </div>

        <div className="rounded-lg border border-border/80 bg-muted/20 p-3 space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="font-medium text-foreground">Beta Rollout</div>
              <div className="text-[11px] text-muted-foreground">
                Restrict to selected workspaces on a qualifying plan
              </div>
            </div>
            <Switch
              checked={isBeta}
              disabled={saving}
              onCheckedChange={setIsBeta}
            />
          </div>

          {isBeta && (
            <div className="space-y-2.5 pt-1 border-t border-border/60">
              <div className="flex items-center gap-2">
                <Label className="text-[11px] shrink-0">Required Plan:</Label>
                <select
                  value={betaPlan}
                  onChange={(e) => {
                    const nextPlan = e.target.value as "free" | "growth" | "enterprise";
                    setBetaPlan(nextPlan);
                    const reqRank = PLAN_ORDER[nextPlan] ?? 0;
                    setSelectedTenants((prev) =>
                      prev.filter((id) => {
                        const t = tenants.find((x) => x.id === id);
                        return t ? (PLAN_ORDER[t.plan_code] ?? 0) >= reqRank : false;
                      }),
                    );
                  }}
                  className="h-7 rounded border border-border bg-background px-2 text-xs capitalize"
                >
                  <option value="free">Starter (free+)</option>
                  <option value="growth">Growth (growth+)</option>
                  <option value="enterprise">Enterprise</option>
                </select>
              </div>

              <div className="space-y-1">
                <div className="text-[11px] text-muted-foreground">
                  Qualifying workspaces ({qualifyingTenants.length}):
                </div>
                {qualifyingTenants.length === 0 ? (
                  <p className="text-[11px] text-muted-foreground italic">
                    No active workspaces on {betaPlan} or higher.
                  </p>
                ) : (
                  <div className="max-h-28 overflow-y-auto space-y-1 rounded border border-border/60 bg-background p-2">
                    {qualifyingTenants.map((t) => (
                      <label
                        key={t.id}
                        className="flex items-center justify-between gap-2 text-[11px] cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          <input
                            type="checkbox"
                            checked={selectedTenants.includes(t.id)}
                            onChange={() => toggleTenant(t.id)}
                          />
                          <span className="truncate">{t.name}</span>
                        </span>
                        <span className="text-muted-foreground capitalize">
                          {t.plan_code}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={saving}
              onClick={() =>
                onSave({
                  is_beta: isBeta,
                  beta_plan_code: isBeta ? betaPlan : null,
                  beta_tenant_ids: isBeta ? selectedTenants : [],
                })
              }
            >
              Save Rollout
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function FeatureFlagsView() {
  const qc = useQueryClient();
  const { data = [], isLoading } = useQuery({
    queryKey: ["admin-features"],
    queryFn: fetchAdminFeatures,
  });
  const { data: tenantsResp } = useQuery({
    queryKey: ["admin-tenants-all"],
    queryFn: () => fetchAdminTenants({ page: 1, page_size: 100 }),
  });
  const tenants = tenantsResp?.items ?? [];

  const mutation = useMutation({
    mutationFn: ({
      code,
      payload,
    }: {
      code: string;
      payload: {
        is_globally_enabled?: boolean;
        is_beta?: boolean;
        beta_plan_code?: "free" | "growth" | "enterprise" | null;
        beta_tenant_ids?: string[];
      };
    }) => updateAdminFeature(code, payload),
    onSuccess: (updated) => {
      void qc.invalidateQueries({ queryKey: ["admin-features"] });
      toast.success(
        `${updated.label} updated (${updated.is_globally_enabled ? "active" : "disabled"}${updated.is_beta ? `, beta: ${updated.beta_plan_code}` : ""})`,
      );
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Global Feature Kill-Switches & Beta Rollouts"
        description="Toggle features platform-wide or roll out beta features to qualifying plan workspaces."
      />
      {isLoading ? (
        <div className="grid gap-3 md:grid-cols-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {data.map((feat: AdminFeatureFlag) => (
            <FeatureFlagCard
              key={`${feat.code}-${feat.is_beta}-${feat.beta_plan_code ?? ""}-${feat.beta_tenant_ids?.join(",") ?? ""}`}
              feat={feat}
              tenants={tenants}
              saving={mutation.isPending}
              onSave={(payload) => mutation.mutate({ code: feat.code, payload })}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function PlanEditorCard({
  plan,
  featureCatalog,
  onSave,
  saving,
}: {
  plan: AdminPlan;
  featureCatalog: AdminFeatureFlag[];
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
  const [entitlementCodes, setEntitlementCodes] = useState<string[]>(
    plan.entitlement_codes ?? [],
  );
  const [active, setActive] = useState(plan.is_active);

  const toggleFeatureCode = (code: string) => {
    setEntitlementCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    );
  };

  return (
    <Card className="ring-1 ring-black/5 shadow-sm">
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
            <Label className="text-[11px]">Stores (-1=∞)</Label>
            <Input type="number" value={maxSf} onChange={(e) => setMaxSf(e.target.value)} className="h-8 text-xs" />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Products</Label>
            <Input type="number" value={maxProd} onChange={(e) => setMaxProd(e.target.value)} className="h-8 text-xs" />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Team</Label>
            <Input type="number" value={maxTeam} onChange={(e) => setMaxTeam(e.target.value)} className="h-8 text-xs" />
          </div>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Platform Fee (bps, 100 = 1%)</Label>
          <Input type="number" value={feeBps} onChange={(e) => setFeeBps(e.target.value)} className="h-8 text-xs" />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Included Features</Label>
          <div className="max-h-40 overflow-y-auto space-y-1.5 rounded-lg border border-border/80 bg-muted/20 p-2.5">
            {featureCatalog.map((feat) => (
              <label
                key={feat.code}
                className="flex items-center gap-2 text-xs cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={entitlementCodes.includes(feat.code)}
                  onChange={() => toggleFeatureCode(feat.code)}
                />
                <span className="truncate">{feat.label}</span>
              </label>
            ))}
          </div>
        </div>
        <Button
          size="sm"
          variant="primary"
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
              entitlement_codes: entitlementCodes,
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
  const { data: featureCatalog = [] } = useQuery({
    queryKey: ["admin-features"],
    queryFn: fetchAdminFeatures,
  });

  const mutation = useMutation({
    mutationFn: ({ code, payload }: { code: string; payload: Partial<AdminPlan> }) =>
      updateAdminPlan(code, payload),
    onSuccess: (updated) => {
      void qc.invalidateQueries({ queryKey: ["admin-plans"] });
      toast.success(`Updated ${updated.name} plan`);
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subscription Plans"
        description="Modify pricing, resource quotas, platform fees, and included features in real time."
      />
      {isLoading ? (
        <div className="grid gap-4 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-80 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          {data.map((plan) => (
            <PlanEditorCard
              key={`${plan.code}-${plan.entitlement_codes?.join(",") ?? ""}`}
              plan={plan}
              featureCatalog={featureCatalog}
              saving={mutation.isPending}
              onSave={(payload) => mutation.mutate({ code: plan.code, payload })}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function TenantsView() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [editingTenant, setEditingTenant] = useState<AdminTenant | null>(null);
  const pageSize = 20;

  const { data, isLoading } = useQuery({
    queryKey: ["admin-tenants", search, page],
    queryFn: () => fetchAdminTenants({ search, page, page_size: pageSize }),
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
      <PageHeader
        title="Tenants & Overrides"
        description="Override tenant plans, suspend accounts, or toggle per-tenant features."
        actions={
          <div className="relative w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search tenants..."
              className="h-9 pl-9 bg-white"
            />
          </div>
        }
      />

      <Card className="ring-1 ring-black/5 shadow-sm">
        <CardContent className="p-0 overflow-x-auto">
          {isLoading ? (
            <div className="p-4 space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded-lg" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="py-14 text-center text-sm text-muted-foreground">
              No tenants found.
            </div>
          ) : (
            <>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <th className="px-4 py-3">Tenant</th>
                    <th className="px-4 py-3">Plan</th>
                    <th className="px-4 py-3">Usage (Stores / Products / Team)</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((t) => (
                    <tr key={t.id} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar size="sm" fallback={t.name} />
                          <span className="font-medium">{t.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 capitalize">
                        {t.plan_name}{" "}
                        <span className="text-xs text-muted-foreground">
                          ({t.subscription_status})
                        </span>
                      </td>
                      <td className="px-4 py-3 tabular-nums text-xs text-muted-foreground">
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
              <AdminPagination
                page={page}
                pageSize={pageSize}
                total={data?.total ?? 0}
                onPageChange={setPage}
              />
            </>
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
                  <div className="text-muted-foreground">Flag tenant account as suspended</div>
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
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const { data, isLoading } = useQuery({
    queryKey: ["admin-storefronts", search, page],
    queryFn: () => fetchAdminStorefronts({ search, page, page_size: pageSize }),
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
      <PageHeader
        title="Storefronts Directory"
        description="All storefronts across every tenant."
        actions={
          <div className="relative w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search storefronts..."
              className="h-9 pl-9 bg-white"
            />
          </div>
        }
      />

      <Card className="ring-1 ring-black/5 shadow-sm">
        <CardContent className="p-0 overflow-x-auto">
          {isLoading ? (
            <div className="p-4 space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded-lg" />
              ))}
            </div>
          ) : (data?.items ?? []).length === 0 ? (
            <div className="py-14 text-center text-sm text-muted-foreground">
              No storefronts found.
            </div>
          ) : (
            <>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <th className="px-4 py-3">Storefront</th>
                    <th className="px-4 py-3">Tenant</th>
                    <th className="px-4 py-3">Slug</th>
                    <th className="px-4 py-3">Orders</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.items ?? []).map((sf) => (
                    <tr key={sf.id} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="px-4 py-3 font-medium">{sf.name}</td>
                      <td className="px-4 py-3 text-muted-foreground">{sf.tenant_name}</td>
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
              <AdminPagination
                page={page}
                pageSize={pageSize}
                total={data?.total ?? 0}
                onPageChange={setPage}
              />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function CustomersView() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedEmail, setSelectedEmail] = useState<string | null>(null);
  const pageSize = 20;

  const { data, isLoading } = useQuery({
    queryKey: ["admin-customers", search, page],
    queryFn: () => fetchAdminCustomers({ search, page, page_size: pageSize }),
  });

  const ordersQuery = useQuery({
    queryKey: ["admin-customer-orders", selectedEmail],
    queryFn: () => fetchAdminCustomerOrders(selectedEmail!),
    enabled: Boolean(selectedEmail),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cross-Store Customers & Orders"
        description="Track every order across all stores for any email — including anonymous/guest checkouts."
        actions={
          <div className="relative w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search customer email..."
              className="h-9 pl-9 bg-white"
            />
          </div>
        }
      />

      <Card className="ring-1 ring-black/5 shadow-sm">
        <CardContent className="p-0 overflow-x-auto">
          {isLoading ? (
            <div className="p-4 space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded-lg" />
              ))}
            </div>
          ) : (data?.items ?? []).length === 0 ? (
            <div className="py-14 text-center text-sm text-muted-foreground">
              No customers found.
            </div>
          ) : (
            <>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Account</th>
                    <th className="px-4 py-3">Stores</th>
                    <th className="px-4 py-3">Orders</th>
                    <th className="px-4 py-3">Total Spent</th>
                    <th className="px-4 py-3 text-right">History</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.items ?? []).map((c) => (
                    <tr key={c.email} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar size="sm" fallback={c.email} />
                          <span className="font-medium">{c.email}</span>
                        </div>
                      </td>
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
              <AdminPagination
                page={page}
                pageSize={pageSize}
                total={data?.total ?? 0}
                onPageChange={setPage}
              />
            </>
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
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                </div>
              ) : (ordersQuery.data ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground">No orders found.</p>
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
                      <Badge
                        variant={
                          o.status === "paid" || o.status === "completed"
                            ? "default"
                            : "outline"
                        }
                      >
                        {o.status}
                      </Badge>
                    </div>
                    <div className="space-y-1 text-muted-foreground">
                      {o.items.map((it) => (
                        <div key={it.id} className="flex justify-between">
                          <span>
                            {it.quantity}× {it.product_name}
                            {it.variant_label ? ` (${it.variant_label})` : ""}
                          </span>
                          <span className="font-medium text-foreground">
                            {money(it.subtotal, o.currency)}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="flex justify-between border-t pt-2 font-semibold">
                      <span className="text-muted-foreground font-normal">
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
      <PageHeader
        title="Platform Support Inbox"
        description="Merchant tickets submitted from their dashboard Support page."
      />

      {tickets.length === 0 ? (
        <Card className="ring-1 ring-black/5 shadow-sm">
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No merchant platform support tickets yet.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-12">
          <Card className="lg:col-span-5 ring-1 ring-black/5 shadow-sm">
            <CardContent className="divide-y p-0">
              {tickets.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedId(t.id)}
                  className={`w-full px-4 py-3 text-left transition-colors ${
                    t.id === activeId ? "bg-blue-50/70" : "hover:bg-muted/30"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-muted-foreground">{t.ticket_number}</span>
                    <Badge variant={t.status === "open" ? "warning" : "outline"}>
                      {t.status}
                    </Badge>
                  </div>
                  <div className="mt-1 font-semibold text-sm truncate">{t.subject}</div>
                  <div className="text-xs text-muted-foreground truncate">
                    {t.tenant_name || t.customer_email}
                  </div>
                </button>
              ))}
            </CardContent>
          </Card>

          <Card className="lg:col-span-7 ring-1 ring-black/5 shadow-sm">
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
                            isAdmin ? "ml-8 bg-gray-900 text-white" : "mr-8 bg-muted"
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

export default function App() {
  const qc = useQueryClient();
  const [section, setSection] = useState<Section>("overview");
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isCommandOpen, setIsCommandOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const commandItems = useMemo<CommandPaletteItem[]>(
    () =>
      NAV_GROUPS.flatMap((group) =>
        group.items.map((item) => {
          const Icon = item.icon;
          return {
            id: `admin-nav-${item.id}`,
            label: item.label,
            group: group.heading,
            icon: <Icon className="h-3.5 w-3.5" />,
            onSelect: () => setSection(item.id),
          };
        }),
      ),
    [],
  );

  const meQuery = useQuery({
    queryKey: ["admin-me"],
    queryFn: fetchAdminMe,
    retry: false,
  });

  if (meQuery.isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAFB]">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!meQuery.data) {
    return <LoginPage onSuccess={() => void qc.invalidateQueries({ queryKey: ["admin-me"] })} />;
  }

  return (
    <div className="min-h-screen bg-[#FAFAFB] text-foreground">
      {/* Top Navbar mirroring oja-app DashboardNavbar */}
      <header className="fixed top-0 left-0 right-0 z-30 h-14 border-b border-border/80 bg-white/90 backdrop-blur-md">
        <div className="flex h-full items-center justify-between gap-4 px-4">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setIsSidebarOpen((prev) => !prev)}
              aria-label="Toggle Sidebar"
              className="h-8 w-8"
            >
              <PanelLeft className="h-4 w-4" />
            </Button>

            <button
              type="button"
              onClick={() => setSection("overview")}
              className="flex items-center gap-2 shrink-0"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gray-900 text-xs font-bold text-white shadow-xs">
                ọ
              </span>
              <span className="hidden sm:inline text-sm font-semibold tracking-tight text-foreground">
                ọjà
              </span>
              <Badge variant="outline" className="hidden sm:inline-flex text-[10px]">
                Admin
              </Badge>
            </button>

            <nav
              aria-label="Breadcrumb"
              className="hidden md:flex items-center gap-1 text-xs text-muted-foreground truncate"
            >
              <ChevronRight className="h-3.5 w-3.5 text-border shrink-0" />
              <span>Control Plane</span>
              <ChevronRight className="h-3.5 w-3.5 text-border shrink-0" />
              <span className="font-medium text-foreground">
                {SECTION_TITLES[section]}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsCommandOpen(true)}
              className="hidden sm:inline-flex items-center gap-2 h-8 rounded-lg border border-border/80 bg-muted/40 px-2.5 text-xs text-muted-foreground transition-colors hover:bg-muted/80 hover:text-foreground"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Quick jump…</span>
              <kbd className="ml-2 rounded border border-border bg-white px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                ⌘K
              </kbd>
            </button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="flex items-center gap-2 rounded-full p-1 transition-colors hover:bg-muted"
                >
                  <Avatar size="sm" fallback={meQuery.data.full_name || meQuery.data.email} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 bg-white">
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-0.5">
                    <p className="text-sm font-medium">{meQuery.data.full_name}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {meQuery.data.email}
                    </p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={async () => {
                    await adminLogout();
                    qc.setQueryData(["admin-me"], null);
                  }}
                  className="text-destructive focus:text-destructive cursor-pointer"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <div className="flex pt-14">
        {/* Sidebar mirroring oja-app DashboardSidebar */}
        <aside
          className={`fixed top-14 bottom-0 left-0 z-20 flex flex-col justify-between border-r border-border/80 bg-white transition-all duration-200 ${
            isSidebarOpen ? "w-64 translate-x-0" : "w-16 -translate-x-full lg:translate-x-0"
          }`}
        >
          <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
            {NAV_GROUPS.map((group) => (
              <div key={group.heading} className="space-y-1">
                {isSidebarOpen && (
                  <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                    {group.heading}
                  </div>
                )}
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSection(item.id);
                        if (window.innerWidth < 1024) setIsSidebarOpen(false);
                      }}
                      title={!isSidebarOpen ? item.label : undefined}
                      className={`w-full flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors ${
                        active
                          ? "bg-gray-900 text-white shadow-xs"
                          : "text-gray-600 hover:bg-muted/70 hover:text-foreground"
                      } ${!isSidebarOpen ? "justify-center" : ""}`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {isSidebarOpen && <span className="truncate">{item.label}</span>}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          {isSidebarOpen && (
            <div className="border-t border-border/80 p-3">
              <div className="rounded-lg border border-border/70 bg-muted/30 p-3 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-foreground">
                  <Shield className="h-3.5 w-3.5 text-emerald-600" />
                  Control Plane
                </div>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Signed in as {meQuery.data.role}
                </p>
              </div>
            </div>
          )}
        </aside>

        <main
          className={`flex-1 min-w-0 p-5 sm:p-6 lg:p-8 transition-all duration-200 ${
            isSidebarOpen ? "lg:ml-64" : "lg:ml-16"
          }`}
        >
          <div className="mx-auto max-w-7xl">
            {section === "overview" && <OverviewView onNavigate={setSection} />}
            {section === "features" && <FeatureFlagsView />}
            {section === "plans" && <PlansView />}
            {section === "tenants" && <TenantsView />}
            {section === "storefronts" && <StorefrontsView />}
            {section === "customers" && <CustomersView />}
            {section === "support" && <PlatformSupportView />}
          </div>
        </main>
      </div>

      {isSidebarOpen && (
        <div
          className="fixed inset-0 z-10 bg-gray-950/35 backdrop-blur-[1px] lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      <CommandPalette
        open={isCommandOpen}
        onOpenChange={setIsCommandOpen}
        items={commandItems}
      />
    </div>
  );
}
