import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  toast,
} from "@oja/ui";
import { Gift, Plus, RefreshCw, Tag, TicketPercent } from "lucide-react";
import { fetchStorefronts } from "@/api/storefronts/fetchStorefronts";
import {
  createCoupon,
  createReferral,
  fetchCoupons,
  fetchReferrals,
  toggleCoupon,
  type Coupon,
} from "@/api/promotions/promotions";
import { AppLoader } from "@/components/loaders/AppLoader";
import { FeatureGate } from "@/components/billing/FeatureGate";
import { PaginationBar } from "@/components/ui/PaginationBar";
import { useEntitlements } from "@/hooks/useEntitlements";

type Tab = "coupons" | "referrals";

function storeLabel(storefronts: Array<{ id: string; name: string }>, id?: string | null) {
  if (!id) return "All storefronts";
  return storefronts.find((s) => s.id === id)?.name ?? id.slice(0, 8);
}

function CouponForm({ onDone }: { onDone: () => void }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    storefront_id: "all",
    code: "",
    name: "",
    discount_type: "percentage",
    discount_value: "10",
    currency: "NGN",
    min_order_amount: "",
    max_discount_amount: "",
    max_redemptions: "",
    ends_at: "",
  });

  const { data: storefrontsData } = useQuery({
    queryKey: ["storefronts", 1, 100],
    queryFn: fetchStorefronts,
  });

  const mutation = useMutation({
    mutationFn: createCoupon,
    onSuccess: () => {
      toast.success("Coupon created");
      queryClient.invalidateQueries({ queryKey: ["coupons"] });
      onDone();
    },
    onError: (error) => toast.error("Could not create coupon", { description: error.message }),
  });

  const set = (key: keyof typeof form, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <Card className="mb-6 border-emerald-200 bg-emerald-50/40">
      <CardHeader>
        <CardTitle>New coupon</CardTitle>
        <CardDescription>Create a code shoppers can apply in their cart.</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate({
              storefront_id: form.storefront_id === "all" ? undefined : form.storefront_id,
              code: form.code,
              name: form.name || undefined,
              discount_type: form.discount_type as "percentage" | "fixed",
              discount_value: Number(form.discount_value),
              currency: form.currency,
              min_order_amount: form.min_order_amount ? Number(form.min_order_amount) : undefined,
              max_discount_amount: form.max_discount_amount ? Number(form.max_discount_amount) : undefined,
              max_redemptions: form.max_redemptions ? Number(form.max_redemptions) : undefined,
              ends_at: form.ends_at ? new Date(form.ends_at).toISOString() : undefined,
            });
          }}
        >
          <div className="space-y-1.5">
            <Label>Code</Label>
            <Input required value={form.code} onChange={(e) => set("code", e.target.value.toUpperCase())} placeholder="SAVE10" />
          </div>
          <div className="space-y-1.5">
            <Label>Name</Label>
            <Input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Launch offer" />
          </div>
          <div className="space-y-1.5">
            <Label>Storefront</Label>
            <Select value={form.storefront_id} onValueChange={(v) => set("storefront_id", v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-white">
                <SelectItem value="all">All storefronts</SelectItem>
                {(storefrontsData?.data ?? []).map((sf) => (
                  <SelectItem key={sf.id} value={sf.id}>{sf.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Discount type</Label>
            <Select value={form.discount_type} onValueChange={(v) => set("discount_type", v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-white">
                <SelectItem value="percentage">Percentage</SelectItem>
                <SelectItem value="fixed">Fixed amount</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Value</Label>
            <Input type="number" min="0" step="0.01" required value={form.discount_value} onChange={(e) => set("discount_value", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Max discount (optional)</Label>
            <Input type="number" min="0" step="0.01" value={form.max_discount_amount} onChange={(e) => set("max_discount_amount", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Minimum order (optional)</Label>
            <Input type="number" min="0" step="0.01" value={form.min_order_amount} onChange={(e) => set("min_order_amount", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Max redemptions (optional)</Label>
            <Input type="number" min="1" value={form.max_redemptions} onChange={(e) => set("max_redemptions", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Ends at (optional)</Label>
            <Input type="datetime-local" value={form.ends_at} onChange={(e) => set("ends_at", e.target.value)} />
          </div>
          <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-3">
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Creating…" : "Create coupon"}
            </Button>
            <Button type="button" variant="outline" onClick={onDone}>Cancel</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function ReferralForm({ onDone }: { onDone: () => void }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    storefront_id: "all",
    code: "",
    owner_email: "",
    reward_type: "percentage",
    reward_value: "10",
    referee_discount_value: "10",
    max_redemptions: "",
  });
  const { data: storefrontsData } = useQuery({
    queryKey: ["storefronts", 1, 100],
    queryFn: fetchStorefronts,
  });

  const mutation = useMutation({
    mutationFn: createReferral,
    onSuccess: () => {
      toast.success("Referral code created");
      queryClient.invalidateQueries({ queryKey: ["referrals"] });
      onDone();
    },
    onError: (error) => toast.error("Could not create referral code", { description: error.message }),
  });

  const set = (key: keyof typeof form, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <Card className="mb-6 border-emerald-200 bg-emerald-50/40">
      <CardHeader>
        <CardTitle>New referral code</CardTitle>
        <CardDescription>Give advocates a shareable code and reward them when it converts.</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate({
              storefront_id: form.storefront_id === "all" ? undefined : form.storefront_id,
              code: form.code,
              owner_email: form.owner_email || undefined,
              reward_type: form.reward_type as "percentage" | "fixed",
              reward_value: Number(form.reward_value),
              referee_discount_type: form.reward_type as "percentage" | "fixed",
              referee_discount_value: Number(form.referee_discount_value),
              max_redemptions: form.max_redemptions ? Number(form.max_redemptions) : undefined,
            });
          }}
        >
          <div className="space-y-1.5">
            <Label>Code</Label>
            <Input required value={form.code} onChange={(e) => set("code", e.target.value.toUpperCase())} placeholder="FRIEND20" />
          </div>
          <div className="space-y-1.5">
            <Label>Owner email</Label>
            <Input type="email" value={form.owner_email} onChange={(e) => set("owner_email", e.target.value)} placeholder="advocate@example.com" />
          </div>
          <div className="space-y-1.5">
            <Label>Storefront</Label>
            <Select value={form.storefront_id} onValueChange={(v) => set("storefront_id", v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-white">
                <SelectItem value="all">All storefronts</SelectItem>
                {(storefrontsData?.data ?? []).map((sf) => (
                  <SelectItem key={sf.id} value={sf.id}>{sf.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Reward type</Label>
            <Select value={form.reward_type} onValueChange={(v) => set("reward_type", v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-white">
                <SelectItem value="percentage">Percentage</SelectItem>
                <SelectItem value="fixed">Fixed amount</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Advocate reward</Label>
            <Input type="number" min="0" step="0.01" value={form.reward_value} onChange={(e) => set("reward_value", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Referee discount</Label>
            <Input type="number" min="0" step="0.01" value={form.referee_discount_value} onChange={(e) => set("referee_discount_value", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Max redemptions (optional)</Label>
            <Input type="number" min="1" value={form.max_redemptions} onChange={(e) => set("max_redemptions", e.target.value)} />
          </div>
          <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-3">
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Creating…" : "Create referral code"}
            </Button>
            <Button type="button" variant="outline" onClick={onDone}>Cancel</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

export default function PromotionsPage() {
  const queryClient = useQueryClient();
  const { hasFeature } = useEntitlements();
  const canUseCoupons = hasFeature("promotions_coupons");
  const canUseReferrals = hasFeature("promotions_referrals");
  const [tab, setTab] = useState<Tab>("coupons");
  const [showForm, setShowForm] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const canWriteActiveTab = tab === "coupons" ? canUseCoupons : canUseReferrals;

  const { data: storefrontsData } = useQuery({
    queryKey: ["storefronts", 1, 100],
    queryFn: fetchStorefronts,
  });
  const storefronts = useMemo(
    () => storefrontsData?.data ?? [],
    [storefrontsData],
  );

  const couponsQuery = useQuery({
    queryKey: ["coupons"],
    queryFn: () => fetchCoupons(),
    enabled: tab === "coupons",
  });
  const referralsQuery = useQuery({
    queryKey: ["referrals"],
    queryFn: () => fetchReferrals(),
    enabled: tab === "referrals",
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => toggleCoupon(id, active),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["coupons"] }),
    onError: (error) => toast.error("Could not update coupon", { description: error.message }),
  });

  const coupons = useMemo(() => couponsQuery.data ?? [], [couponsQuery.data]);
  const referrals = useMemo(() => referralsQuery.data ?? [], [referralsQuery.data]);

  const activeItemsCount = tab === "coupons" ? coupons.length : referrals.length;
  const totalPromoPages = Math.max(1, Math.ceil(activeItemsCount / pageSize));
  const safePromoPage = Math.min(page, totalPromoPages);
  const pagedCoupons = useMemo(
    () => coupons.slice((safePromoPage - 1) * pageSize, safePromoPage * pageSize),
    [coupons, safePromoPage, pageSize],
  );
  const pagedReferrals = useMemo(
    () => referrals.slice((safePromoPage - 1) * pageSize, safePromoPage * pageSize),
    [referrals, safePromoPage, pageSize],
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Promotions</h1>
          <p className="mt-1 text-gray-600">
            Coupons, referral codes, and discounts across your storefronts.
          </p>
        </div>
        {canWriteActiveTab && (
          <Button
            onClick={() => setShowForm((v) => !v)}
            variant={showForm ? "outline" : "primary"}
          >
            {showForm ? "Close form" : <><Plus className="mr-2 h-4 w-4" /> New {tab === "coupons" ? "coupon" : "referral"}</>}
          </Button>
        )}
      </div>

      {!canWriteActiveTab && (
        <FeatureGate
          feature={tab === "coupons" ? "promotions_coupons" : "promotions_referrals"}
          mode="inline"
        >
          <></>
        </FeatureGate>
      )}

      <div className="flex gap-2">
        <Button
          variant={tab === "coupons" ? "primary" : "outline"}
          onClick={() => { setTab("coupons"); setShowForm(false); setPage(1); }}
        >
          <Tag className="mr-2 h-4 w-4" /> Coupons ({coupons.length})
        </Button>
        <Button
          variant={tab === "referrals" ? "primary" : "outline"}
          onClick={() => { setTab("referrals"); setShowForm(false); setPage(1); }}
        >
          <Gift className="mr-2 h-4 w-4" /> Referrals ({referrals.length})
        </Button>
      </div>

      {canWriteActiveTab &&
        showForm &&
        (tab === "coupons" ? (
          <CouponForm onDone={() => setShowForm(false)} />
        ) : (
          <ReferralForm onDone={() => setShowForm(false)} />
        ))}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>{tab === "coupons" ? "Coupons" : "Referral codes"}</CardTitle>
            <CardDescription>
              {tab === "coupons"
                ? "Track usage and pause codes at any time."
                : "Track advocates and the orders their codes generated."}
            </CardDescription>
          </div>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void (tab === "coupons" ? couponsQuery.refetch() : referralsQuery.refetch())}
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
        </CardHeader>
        <CardContent>
          {(tab === "coupons" ? couponsQuery.isLoading : referralsQuery.isLoading) ? (
            <div className="flex h-48 items-center justify-center"><AppLoader /></div>
          ) : tab === "coupons" ? (
            coupons.length === 0 ? (
              <div className="py-12 text-center">
                <TicketPercent className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">No coupons yet. Create one to get started.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="py-2">Code</th>
                      <th className="py-2">Discount</th>
                      <th className="py-2">Storefront</th>
                      <th className="py-2">Used</th>
                      <th className="py-2">Status</th>
                      <th className="py-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedCoupons.map((coupon: Coupon) => (
                      <tr key={coupon.id} className="border-b last:border-0">
                        <td className="py-3">
                          <div className="font-medium">{coupon.code}</div>
                          {coupon.name && <div className="text-xs text-muted-foreground">{coupon.name}</div>}
                        </td>
                        <td className="py-3">
                          {coupon.discount_type === "percentage"
                            ? `${coupon.discount_value}%`
                            : `${coupon.currency} ${coupon.discount_value}`}
                        </td>
                        <td className="py-3 text-muted-foreground">{storeLabel(storefronts, coupon.storefront_id)}</td>
                        <td className="py-3">
                          {coupon.redeemed_count}
                          {coupon.max_redemptions ? ` / ${coupon.max_redemptions}` : ""}
                        </td>
                        <td className="py-3">
                          <span className={`rounded-full px-2 py-0.5 text-xs ${coupon.is_active ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-600"}`}>
                            {coupon.is_active ? "Active" : "Paused"}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={!canUseCoupons || toggleMutation.isPending}
                            onClick={() => toggleMutation.mutate({ id: coupon.id, active: !coupon.is_active })}
                          >
                            {coupon.is_active ? "Pause" : "Activate"}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <PaginationBar
                  page={safePromoPage}
                  pageSize={pageSize}
                  total={coupons.length}
                  onPageChange={setPage}
                  onPageSizeChange={setPageSize}
                />
              </div>
            )
          ) : referrals.length === 0 ? (
            <div className="py-12 text-center">
              <Gift className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">No referral codes yet.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="py-2">Code</th>
                    <th className="py-2">Owner</th>
                    <th className="py-2">Reward</th>
                    <th className="py-2">Referee discount</th>
                    <th className="py-2">Redemptions</th>
                    <th className="py-2">Storefront</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedReferrals.map((ref) => (
                    <tr key={ref.id} className="border-b last:border-0">
                      <td className="py-3 font-medium">{ref.code}</td>
                      <td className="py-3 text-muted-foreground">{ref.owner_email ?? "—"}</td>
                      <td className="py-3">
                        {ref.reward_type === "percentage" ? `${ref.reward_value}%` : `₦${ref.reward_value}`}
                      </td>
                      <td className="py-3">
                        {ref.referee_discount_value != null
                          ? `${ref.referee_discount_value}${ref.referee_discount_type === "percentage" ? "%" : " NGN"}`
                          : "—"}
                      </td>
                      <td className="py-3">
                        {ref.redeemed_count}{ref.max_redemptions ? ` / ${ref.max_redemptions}` : ""}
                      </td>
                      <td className="py-3 text-muted-foreground">{storeLabel(storefronts, ref.storefront_id)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <PaginationBar
                page={safePromoPage}
                pageSize={pageSize}
                total={referrals.length}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
