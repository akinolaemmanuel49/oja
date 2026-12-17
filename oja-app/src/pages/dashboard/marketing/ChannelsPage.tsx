import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  toast,
} from "@oja/ui";
import {
  Copy,
  Download,
  ExternalLink,
  Mail,
  Megaphone,
  MessageCircle,
  RefreshCw,
  Search,
  Send,
  Share2,
  Users,
} from "lucide-react";
import {
  createCampaign,
  dispatchCampaign,
  fetchCampaigns,
  fetchChannelConfigs,
  upsertChannelConfig,
  type CampaignCategory,
  type ChannelType,
} from "@/api/channels/channels";
import { fetchMailingSubscribers } from "@/api/marketing/fetchMailingSubscribers";
import { fetchStorefronts } from "@/api/storefronts/fetchStorefronts";
import { FeatureGate } from "@/components/billing/FeatureGate";
import { AppLoader } from "@/components/loaders/AppLoader";
import { useEntitlements } from "@/hooks/useEntitlements";

const CHANNEL_META: Array<{
  type: ChannelType;
  label: string;
  placeholder: string;
  hint: string;
}> = [
  {
    type: "whatsapp",
    label: "WhatsApp",
    placeholder: "+2348012345678",
    hint: "Phone number with country code — opens wa.me chat links (no Business API required).",
  },
  {
    type: "instagram",
    label: "Instagram",
    placeholder: "@yourstore",
    hint: "Instagram handle or profile URL.",
  },
  {
    type: "facebook",
    label: "Facebook",
    placeholder: "yourstorepage",
    hint: "Facebook page username or full URL.",
  },
  {
    type: "telegram",
    label: "Telegram",
    placeholder: "@yourstore",
    hint: "Telegram username, channel, or invite link.",
  },
  {
    type: "x",
    label: "X (Twitter)",
    placeholder: "@yourstore",
    hint: "X handle or profile URL.",
  },
  {
    type: "email",
    label: "Email",
    placeholder: "support@yourstore.com",
    hint: "Customer-facing email address shown in the storefront Help widget.",
  },
];

function formatDate(value?: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function ChannelsPage() {
  const queryClient = useQueryClient();
  const { hasFeature } = useEntitlements();
  const canUseChannels = hasFeature("mailing_list");

  const [activeTab, setActiveTab] = useState("campaigns");
  const [storefrontFilter, setStorefrontFilter] = useState("all");

  // Campaign composer state
  const [showComposer, setShowComposer] = useState(false);
  const [campaignStoreId, setCampaignStoreId] = useState("all");
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState<CampaignCategory>("promotion");
  const [selectedChannels, setSelectedChannels] = useState<ChannelType[]>([
    "email",
    "whatsapp",
  ]);
  const [ctaLabel, setCtaLabel] = useState("Shop Now");
  const [ctaUrl, setCtaUrl] = useState("");

  // Connected channels state
  const [configStoreId, setConfigStoreId] = useState<string>("");
  const [draftHandles, setDraftHandles] = useState<Record<string, string>>({});
  const [savingChannels, setSavingChannels] = useState<Set<ChannelType>>(
    () => new Set(),
  );
  const [draftShowOnStorefront, setDraftShowOnStorefront] = useState<
    Record<string, boolean>
  >({});

  // Audience state
  const [searchInput, setSearchInput] = useState("");
  const [subStatus, setSubStatus] = useState("all");

  const { data: storefrontsData } = useQuery({
    queryKey: ["storefronts", 1, 100],
    queryFn: fetchStorefronts,
    enabled: canUseChannels,
  });
  const storefronts = useMemo(() => storefrontsData?.data ?? [], [storefrontsData]);
  const effectiveConfigStoreId = configStoreId || storefronts[0]?.id || "";

  const campaignsQuery = useQuery({
    queryKey: ["channel-campaigns", storefrontFilter],
    queryFn: () =>
      fetchCampaigns(storefrontFilter === "all" ? undefined : storefrontFilter),
    enabled: canUseChannels,
  });

  const configsQuery = useQuery({
    queryKey: ["channel-configs", effectiveConfigStoreId],
    queryFn: () => fetchChannelConfigs(effectiveConfigStoreId),
    enabled: canUseChannels && Boolean(effectiveConfigStoreId),
  });

  const subscribersQuery = useQuery({
    queryKey: ["mailing-subscribers", storefrontFilter],
    queryFn: () =>
      fetchMailingSubscribers({
        storefrontId: storefrontFilter === "all" ? undefined : storefrontFilter,
      }),
    enabled: canUseChannels,
  });

  const createMutation = useMutation({
    mutationFn: async (sendImmediately: boolean) => {
      const created = await createCampaign({
        storefront_id: campaignStoreId === "all" ? undefined : campaignStoreId,
        title,
        subject: subject || undefined,
        body,
        category,
        channels: selectedChannels.length ? selectedChannels : ["email"],
        cta_label: ctaLabel || undefined,
        cta_url: ctaUrl || undefined,
      });
      if (sendImmediately) {
        return dispatchCampaign(created.id);
      }
      return created;
    },
    onSuccess: (campaign, sendImmediately) => {
      queryClient.invalidateQueries({ queryKey: ["channel-campaigns"] });
      toast.success(
        sendImmediately
          ? campaign.email_recipients_count > 0
            ? `Sent to ${campaign.email_recipients_count} email subscribers`
            : "Campaign ready to share across channels"
          : "Campaign saved as draft",
      );
      setShowComposer(false);
      setTitle("");
      setSubject("");
      setBody("");
      setCtaUrl("");
    },
    onError: (err) =>
      toast.error("Could not create campaign", {
        description: err instanceof Error ? err.message : "Please try again.",
      }),
  });

  const dispatchMutation = useMutation({
    mutationFn: dispatchCampaign,
    onSuccess: (campaign) => {
      queryClient.invalidateQueries({ queryKey: ["channel-campaigns"] });
      toast.success(
        campaign.email_recipients_count > 0
          ? `Dispatched to ${campaign.email_recipients_count} email subscribers`
          : "Campaign marked as shared",
      );
    },
    onError: (err) =>
      toast.error("Dispatch failed", {
        description: err instanceof Error ? err.message : "Please try again.",
      }),
  });

  const handleSaveChannel = async (payload: {
    storefront_id: string;
    channel_type: ChannelType;
    label?: string;
    handle_or_url: string;
    is_enabled: boolean;
    show_on_storefront: boolean;
  }) => {
    const channelType = payload.channel_type;
    setSavingChannels((prev) => {
      const next = new Set(prev);
      next.add(channelType);
      return next;
    });
    try {
      await upsertChannelConfig(payload);
      await queryClient.invalidateQueries({
        queryKey: ["channel-configs", payload.storefront_id],
      });
      toast.success(`${payload.label ?? "Channel"} saved`);
    } catch (err) {
      toast.error("Could not save channel", {
        description: err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setSavingChannels((prev) => {
        const next = new Set(prev);
        next.delete(channelType);
        return next;
      });
    }
  };

  const toggleChannel = (ctype: ChannelType) => {
    setSelectedChannels((prev) =>
      prev.includes(ctype) ? prev.filter((c) => c !== ctype) : [...prev, ctype],
    );
  };

  const subscribers = useMemo(() => {
    const list = subscribersQuery.data?.items ?? [];
    const q = searchInput.trim().toLowerCase();
    return list.filter((item) => {
      const matchesStatus = subStatus === "all" || item.status === subStatus;
      const haystack = `${item.email} ${item.first_name ?? ""} ${item.last_name ?? ""}`.toLowerCase();
      return matchesStatus && (!q || haystack.includes(q));
    });
  }, [subscribersQuery.data, searchInput, subStatus]);

  const exportCsv = () => {
    const header = ["Email", "First name", "Last name", "Status", "Source", "Subscribed at"];
    const rows = subscribers.map((s) => [
      s.email,
      s.first_name ?? "",
      s.last_name ?? "",
      s.status,
      s.source,
      s.subscribed_at,
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "channels-audience.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Channels</h1>
          <p className="mt-1 text-gray-600">
            Reach customers across Email, WhatsApp, Instagram, Facebook, Telegram, and X — no paid business API verification required.
          </p>
        </div>
        {canUseChannels && (
          <Button
            variant={showComposer ? "outline" : "primary"}
            onClick={() => {
              setActiveTab("campaigns");
              setShowComposer((v) => !v);
            }}
          >
            <Megaphone className="mr-2 h-4 w-4" />
            {showComposer ? "Close composer" : "New campaign"}
          </Button>
        )}
      </div>

      <FeatureGate feature="mailing_list">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <TabsList>
              <TabsTrigger value="campaigns">
                <Send className="mr-1.5 h-3.5 w-3.5" /> Campaigns
              </TabsTrigger>
              <TabsTrigger value="connected">
                <MessageCircle className="mr-1.5 h-3.5 w-3.5" /> Connected Channels
              </TabsTrigger>
              <TabsTrigger value="audience">
                <Users className="mr-1.5 h-3.5 w-3.5" /> Audience ({subscribersQuery.data?.total ?? 0})
              </TabsTrigger>
            </TabsList>

            <Select value={storefrontFilter} onValueChange={setStorefrontFilter}>
              <SelectTrigger className="w-48 bg-white">
                <SelectValue placeholder="All storefronts" />
              </SelectTrigger>
              <SelectContent className="bg-white">
                <SelectItem value="all">All storefronts</SelectItem>
                {storefronts.map((sf) => (
                  <SelectItem key={sf.id} value={sf.id}>
                    {sf.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <TabsContent value="campaigns" className="space-y-4">
            {showComposer && (
              <Card className="border-blue-200 bg-blue-50/30">
                <CardHeader>
                  <CardTitle className="text-base">Broadcast &amp; Share Kit</CardTitle>
                  <CardDescription>
                    Email broadcasts send directly to subscribed shoppers. Social &amp; messaging channels generate instant share links and copy-ready posts.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <div className="space-y-1.5">
                      <Label>Title</Label>
                      <Input
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="Weekend Flash Sale"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Category</Label>
                      <Select
                        value={category}
                        onValueChange={(v) => setCategory(v as CampaignCategory)}
                      >
                        <SelectTrigger className="bg-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-white">
                          <SelectItem value="promotion">Promotion</SelectItem>
                          <SelectItem value="announcement">Announcement</SelectItem>
                          <SelectItem value="product_launch">Product launch</SelectItem>
                          <SelectItem value="newsletter">Newsletter</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Storefront</Label>
                      <Select value={campaignStoreId} onValueChange={setCampaignStoreId}>
                        <SelectTrigger className="bg-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-white">
                          <SelectItem value="all">All storefronts</SelectItem>
                          {storefronts.map((sf) => (
                            <SelectItem key={sf.id} value={sf.id}>
                              {sf.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {selectedChannels.includes("email") && (
                    <div className="space-y-1.5">
                      <Label>Email Subject (optional)</Label>
                      <Input
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        placeholder="Defaults to campaign title"
                      />
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <Label>Message</Label>
                    <Textarea
                      rows={4}
                      value={body}
                      onChange={(e) => setBody(e.target.value)}
                      placeholder="Write your promotion, announcement, or launch update..."
                      className="bg-white"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>CTA Label (optional)</Label>
                      <Input
                        value={ctaLabel}
                        onChange={(e) => setCtaLabel(e.target.value)}
                        placeholder="Shop Now"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>CTA Link URL (optional)</Label>
                      <Input
                        value={ctaUrl}
                        onChange={(e) => setCtaUrl(e.target.value)}
                        placeholder="https://..."
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Target Channels</Label>
                    <div className="flex flex-wrap gap-2">
                      {CHANNEL_META.map((ch) => {
                        const active = selectedChannels.includes(ch.type);
                        return (
                          <button
                            key={ch.type}
                            type="button"
                            onClick={() => toggleChannel(ch.type)}
                            className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                              active
                                ? "border-zinc-900 bg-zinc-900 text-white"
                                : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400"
                            }`}
                          >
                            {ch.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2">
                    <Button
                      disabled={!title.trim() || !body.trim() || createMutation.isPending}
                      onClick={() => createMutation.mutate(true)}
                    >
                      <Send className="mr-1.5 h-4 w-4" />
                      {selectedChannels.includes("email")
                        ? "Send & Generate Share Kit"
                        : "Save & Generate Share Kit"}
                    </Button>
                    <Button
                      variant="outline"
                      disabled={!title.trim() || !body.trim() || createMutation.isPending}
                      onClick={() => createMutation.mutate(false)}
                    >
                      Save as draft
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {campaignsQuery.isLoading ? (
              <div className="flex h-48 items-center justify-center">
                <AppLoader />
              </div>
            ) : (campaignsQuery.data ?? []).length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center text-sm text-muted-foreground">
                  No campaigns yet. Create one to email subscribers or share on WhatsApp, Instagram, Facebook, Telegram, and X.
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {(campaignsQuery.data ?? []).map((c) => (
                  <Card key={c.id}>
                    <CardContent className="space-y-3 py-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold">{c.title}</span>
                            <Badge variant="outline" className="capitalize">
                              {c.category.replace("_", " ")}
                            </Badge>
                            <Badge variant={c.status === "sent" ? "default" : "outline"}>
                              {c.status}
                            </Badge>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">
                            Created {formatDate(c.created_at)}
                            {c.sent_at
                              ? ` · Dispatched ${formatDate(c.sent_at)} (${c.email_recipients_count} email recipients)`
                              : ""}
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          <Button
                            variant="outline"
                            size="xs"
                            onClick={() => {
                              void navigator.clipboard.writeText(c.copy_text);
                              toast.success("Copied post text");
                            }}
                          >
                            <Copy className="mr-1 h-3 w-3" /> Copy text
                          </Button>
                          {c.status === "draft" && (
                            <Button
                              size="xs"
                              disabled={dispatchMutation.isPending}
                              onClick={() => dispatchMutation.mutate(c.id)}
                            >
                              <Send className="mr-1 h-3 w-3" /> Dispatch
                            </Button>
                          )}
                        </div>
                      </div>

                      <p className="whitespace-pre-wrap text-sm text-zinc-700">{c.body}</p>

                      {Object.keys(c.share_links).length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 border-t pt-3">
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                            <Share2 className="h-3.5 w-3.5" /> Share directly:
                          </span>
                          {Object.entries(c.share_links).map(([ch, url]) => (
                            <Button
                              key={ch}
                              variant="outline"
                              size="xs"
                              onClick={() => window.open(url, "_blank", "noopener,noreferrer")}
                            >
                              <span className="capitalize">{ch}</span>
                              <ExternalLink className="ml-1 h-3 w-3" />
                            </Button>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="connected" className="space-y-4">
            <Card>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="text-base">Storefront Contact Channels</CardTitle>
                  <CardDescription>
                    Add your handles or phone numbers — enabled channels appear in the storefront Help widget so shoppers can reach you directly.
                  </CardDescription>
                </div>
                {storefronts.length > 0 && (
                  <Select
                    value={effectiveConfigStoreId}
                    onValueChange={(id) => {
                      setConfigStoreId(id);
                      setDraftHandles({});
                      setDraftShowOnStorefront({});
                    }}
                  >
                    <SelectTrigger className="w-52 bg-white">
                      <SelectValue placeholder="Select storefront" />
                    </SelectTrigger>
                    <SelectContent className="bg-white">
                      {storefronts.map((sf) => (
                        <SelectItem key={sf.id} value={sf.id}>
                          {sf.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                {!effectiveConfigStoreId ? (
                  <p className="text-sm text-muted-foreground">
                    Create a storefront first to connect channels.
                  </p>
                ) : configsQuery.isLoading ? (
                  <div className="flex h-36 items-center justify-center">
                    <AppLoader />
                  </div>
                ) : (
                  CHANNEL_META.map((meta) => {
                    const existing = (configsQuery.data ?? []).find(
                      (c) => c.channel_type === meta.type,
                    );
                    const handleValue =
                      draftHandles[meta.type] ?? existing?.handle_or_url ?? "";
                    const showWidget =
                      draftShowOnStorefront[meta.type] ??
                      existing?.show_on_storefront ??
                      true;
                    return (
                      <div
                        key={meta.type}
                        className="flex flex-col gap-3 rounded-lg border p-3.5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold">{meta.label}</span>
                            {existing?.contact_url && (
                              <a
                                href={existing.contact_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs text-blue-600 hover:underline inline-flex items-center gap-1"
                              >
                                Test link <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground">{meta.hint}</p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <Input
                            value={handleValue}
                            onChange={(e) =>
                              setDraftHandles((prev) => ({
                                ...prev,
                                [meta.type]: e.target.value,
                              }))
                            }
                            placeholder={meta.placeholder}
                            className="h-9 w-52 bg-white text-xs"
                          />
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Switch
                              checked={showWidget}
                              onCheckedChange={(v) =>
                                setDraftShowOnStorefront((prev) => ({
                                  ...prev,
                                  [meta.type]: v,
                                }))
                              }
                            />
                            <span>Show</span>
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={
                              !handleValue.trim() || savingChannels.has(meta.type)
                            }
                            onClick={() =>
                              void handleSaveChannel({
                                storefront_id: effectiveConfigStoreId,
                                channel_type: meta.type,
                                label: meta.label,
                                handle_or_url: handleValue,
                                is_enabled: true,
                                show_on_storefront: showWidget,
                              })
                            }
                          >
                            {savingChannels.has(meta.type) ? "Saving..." : "Save"}
                          </Button>
                        </div>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="audience" className="space-y-4">
            <Card>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Mail className="h-4 w-4" /> Email Subscribers
                  </CardTitle>
                  <CardDescription>
                    Shoppers who opted in on your storefront newsletter blocks.
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void subscribersQuery.refetch()}
                    disabled={subscribersQuery.isFetching}
                  >
                    <RefreshCw
                      className={`mr-2 h-4 w-4 ${subscribersQuery.isFetching ? "animate-spin" : ""}`}
                    />
                    Refresh
                  </Button>
                  <Button variant="outline" size="sm" onClick={exportCsv}>
                    <Download className="mr-2 h-4 w-4" /> Export CSV
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                    <Input
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="Search by email or name..."
                      className="pl-9"
                    />
                  </div>
                  <Select value={subStatus} onValueChange={setSubStatus}>
                    <SelectTrigger className="w-40 bg-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-white">
                      <SelectItem value="all">All statuses</SelectItem>
                      <SelectItem value="subscribed">Subscribed</SelectItem>
                      <SelectItem value="unsubscribed">Unsubscribed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {subscribersQuery.isLoading ? (
                  <div className="flex h-40 items-center justify-center">
                    <AppLoader />
                  </div>
                ) : subscribers.length === 0 ? (
                  <p className="py-10 text-center text-sm text-muted-foreground">
                    No subscribers yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                          <th className="py-2">Email</th>
                          <th className="py-2">Name</th>
                          <th className="py-2">Status</th>
                          <th className="py-2">Source</th>
                          <th className="py-2">Subscribed</th>
                        </tr>
                      </thead>
                      <tbody>
                        {subscribers.map((item) => (
                          <tr key={item.id} className="border-b last:border-0">
                            <td className="py-3 font-medium">{item.email}</td>
                            <td className="py-3 text-muted-foreground">
                              {[item.first_name, item.last_name].filter(Boolean).join(" ") || "—"}
                            </td>
                            <td className="py-3">
                              <span
                                className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                                  item.status === "subscribed"
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-gray-100 text-gray-600"
                                }`}
                              >
                                {item.status}
                              </span>
                            </td>
                            <td className="py-3 text-muted-foreground">{item.source}</td>
                            <td className="py-3 text-muted-foreground">
                              {formatDate(item.subscribed_at)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </FeatureGate>
    </div>
  );
}
