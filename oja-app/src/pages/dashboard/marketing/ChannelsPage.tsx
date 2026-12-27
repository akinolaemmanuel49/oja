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
  toast,
} from "@oja/ui";
import {
  Copy,
  Download,
  ExternalLink,
  Eye,
  LayoutTemplate,
  Mail,
  Megaphone,
  MessageCircle,
  RefreshCw,
  Search,
  Send,
  Share2,
  Users,
  X,
} from "lucide-react";
import {
  dispatchCampaign,
  fetchCampaigns,
  fetchChannelConfigs,
  fetchEmailTemplate,
  upsertChannelConfig,
  type ChannelCampaign,
  type ChannelType,
} from "@/api/channels/channels";
import { EmailCampaignStudio } from "./email-studio/EmailCampaignStudio";
import { TransactionalEmailEditor } from "./email-studio/TransactionalEmailEditor";
import { hydrateTemplateConfig } from "./email-studio/types";
import { PaginationBar } from "@/components/ui/PaginationBar";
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

  // Studio & preview state
  const [studioMode, setStudioMode] = useState<"campaign" | "template" | null>(
    null,
  );
  const [previewCampaign, setPreviewCampaign] =
    useState<ChannelCampaign | null>(null);

  // Connected channels state
  const [configStoreId, setConfigStoreId] = useState<string>("");
  const [draftHandles, setDraftHandles] = useState<Record<string, string>>({});
  const [draftCredentials, setDraftCredentials] = useState<
    Record<string, Record<string, string>>
  >({});
  const [expandedApiChannel, setExpandedApiChannel] =
    useState<ChannelType | null>(null);
  const [savingChannels, setSavingChannels] = useState<Set<ChannelType>>(
    () => new Set(),
  );
  const [draftShowOnStorefront, setDraftShowOnStorefront] = useState<
    Record<string, boolean>
  >({});

  // Audience state
  const [searchInput, setSearchInput] = useState("");
  const [subStatus, setSubStatus] = useState("all");
  const [campaignPage, setCampaignPage] = useState(1);
  const [campaignPageSize, setCampaignPageSize] = useState(10);
  const [audiencePage, setAudiencePage] = useState(1);
  const [audiencePageSize, setAudiencePageSize] = useState(20);

  const { data: storefrontsData } = useQuery({
    queryKey: ["storefronts", 1, 100],
    queryFn: fetchStorefronts,
  });
  const storefronts = useMemo(() => storefrontsData?.data ?? [], [storefrontsData]);
  const effectiveConfigStoreId = configStoreId || storefronts[0]?.id || "";

  const campaignsQuery = useQuery({
    queryKey: ["channel-campaigns", storefrontFilter],
    queryFn: () =>
      fetchCampaigns(storefrontFilter === "all" ? undefined : storefrontFilter),
  });

  const configsQuery = useQuery({
    queryKey: ["channel-configs", effectiveConfigStoreId],
    queryFn: () => fetchChannelConfigs(effectiveConfigStoreId),
    enabled: Boolean(effectiveConfigStoreId),
  });

  const emailTemplateQuery = useQuery({
    queryKey: ["email-template", storefrontFilter],
    queryFn: () =>
      fetchEmailTemplate(
        storefrontFilter === "all" ? undefined : storefrontFilter,
      ),
  });

  const subscribersQuery = useQuery({
    queryKey: ["mailing-subscribers", storefrontFilter],
    queryFn: () =>
      fetchMailingSubscribers({
        storefrontId: storefrontFilter === "all" ? undefined : storefrontFilter,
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
    credentials_json?: Record<string, string>;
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
      setDraftCredentials((prev) => {
        const copy = { ...prev };
        delete copy[channelType];
        return copy;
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

  const subscribers = useMemo(() => {
    const list = subscribersQuery.data?.items ?? [];
    const q = searchInput.trim().toLowerCase();
    return list.filter((item) => {
      const matchesStatus = subStatus === "all" || item.status === subStatus;
      const haystack = `${item.email} ${item.first_name ?? ""} ${item.last_name ?? ""}`.toLowerCase();
      return matchesStatus && (!q || haystack.includes(q));
    });
  }, [subscribersQuery.data, searchInput, subStatus]);

  const campaigns = useMemo(() => campaignsQuery.data ?? [], [campaignsQuery.data]);
  const safeCampaignPage = Math.min(
    campaignPage,
    Math.max(1, Math.ceil(campaigns.length / campaignPageSize)),
  );
  const pagedCampaigns = useMemo(
    () =>
      campaigns.slice(
        (safeCampaignPage - 1) * campaignPageSize,
        safeCampaignPage * campaignPageSize,
      ),
    [campaigns, safeCampaignPage, campaignPageSize],
  );

  const safeAudiencePage = Math.min(
    audiencePage,
    Math.max(1, Math.ceil(subscribers.length / audiencePageSize)),
  );
  const pagedSubscribers = useMemo(
    () =>
      subscribers.slice(
        (safeAudiencePage - 1) * audiencePageSize,
        safeAudiencePage * audiencePageSize,
      ),
    [subscribers, safeAudiencePage, audiencePageSize],
  );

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
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setActiveTab("campaigns");
                setStudioMode("template");
              }}
            >
              <LayoutTemplate className="mr-2 h-4 w-4" />
              Design Header &amp; Footer
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setActiveTab("campaigns");
                setStudioMode("campaign");
              }}
            >
              <Megaphone className="mr-2 h-4 w-4" />
              New campaign
            </Button>
          </div>
        )}
      </div>

      {!canUseChannels && (
        <FeatureGate feature="mailing_list" mode="inline">
          <></>
        </FeatureGate>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <TabsList>
              <TabsTrigger value="campaigns">
                <Send className="mr-1.5 h-3.5 w-3.5" /> Campaigns
              </TabsTrigger>
              <TabsTrigger value="transactional">
                <Mail className="mr-1.5 h-3.5 w-3.5" /> Order Emails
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
                {pagedCampaigns.map((c) => (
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
                          {c.html_body && (
                            <Button
                              variant="outline"
                              size="xs"
                              onClick={() => setPreviewCampaign(c)}
                            >
                              <Eye className="mr-1 h-3 w-3" /> Preview email
                            </Button>
                          )}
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
                              disabled={!canUseChannels || dispatchMutation.isPending}
                              onClick={() => dispatchMutation.mutate(c.id)}
                            >
                              <Send className="mr-1 h-3 w-3" /> Dispatch
                            </Button>
                          )}
                        </div>
                      </div>

                      <p className="whitespace-pre-wrap text-sm text-zinc-700">{c.body}</p>

                      {c.dispatch_results &&
                        Object.keys(c.dispatch_results).length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {Object.entries(c.dispatch_results).map(
                              ([ch, info]) => (
                                <Badge
                                  key={ch}
                                  variant="outline"
                                  className={`text-[11px] capitalize ${
                                    info.status === "sent"
                                      ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                                      : info.status === "failed"
                                        ? "border-red-300 bg-red-50 text-red-700"
                                        : "text-muted-foreground"
                                  }`}
                                >
                                  {ch}:{" "}
                                  {info.status === "sent" &&
                                  typeof info.recipients === "number"
                                    ? `${info.recipients} sent`
                                    : info.status.replace(/_/g, " ")}
                                </Badge>
                              ),
                            )}
                          </div>
                        )}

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
                <PaginationBar
                  page={safeCampaignPage}
                  pageSize={campaignPageSize}
                  total={campaigns.length}
                  onPageChange={setCampaignPage}
                  onPageSizeChange={setCampaignPageSize}
                />
              </div>
            )}
          </TabsContent>

          <TabsContent value="transactional" className="space-y-4">
            <div className={!canUseChannels ? "pointer-events-none opacity-80" : ""}>
              <TransactionalEmailEditor
                key={`${storefrontFilter}-${emailTemplateQuery.data?.updated_at ?? "new"}`}
                storefronts={storefronts.map((sf) => ({ id: sf.id, name: sf.name }))}
                selectedStorefrontId={storefrontFilter}
                onSelectStorefrontId={setStorefrontFilter}
                emailTemplate={emailTemplateQuery.data}
                onSaved={() => {
                  void queryClient.invalidateQueries({
                    queryKey: ["email-template"],
                  });
                }}
              />
            </div>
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
                    const supportsApi =
                      meta.type === "telegram" ||
                      meta.type === "whatsapp" ||
                      meta.type === "facebook";
                    const credsDraft = draftCredentials[meta.type] ?? {};
                    const isApiExpanded = expandedApiChannel === meta.type;
                    const hasDraftCreds = Object.values(credsDraft).some((v) =>
                      v.trim(),
                    );
                    return (
                      <div
                        key={meta.type}
                        className="rounded-lg border p-3.5 space-y-3"
                      >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold">{meta.label}</span>
                              {existing?.has_api_credentials && (
                                <Badge
                                  variant="outline"
                                  className="border-emerald-300 bg-emerald-50 text-emerald-700 text-[10px]"
                                >
                                  API Connected
                                </Badge>
                              )}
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
                              {supportsApi && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedApiChannel((prev) =>
                                      prev === meta.type ? null : meta.type,
                                    )
                                  }
                                  className="text-xs text-muted-foreground hover:text-foreground underline"
                                >
                                  {isApiExpanded
                                    ? "Hide API config"
                                    : "API Auto-Publish (Optional)"}
                                </button>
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
                                !canUseChannels ||
                                !handleValue.trim() ||
                                savingChannels.has(meta.type)
                              }
                              onClick={() =>
                                void handleSaveChannel({
                                  storefront_id: effectiveConfigStoreId,
                                  channel_type: meta.type,
                                  label: meta.label,
                                  handle_or_url: handleValue,
                                  is_enabled: true,
                                  show_on_storefront: showWidget,
                                  credentials_json: hasDraftCreds
                                    ? credsDraft
                                    : undefined,
                                })
                              }
                            >
                              {savingChannels.has(meta.type) ? "Saving..." : "Save"}
                            </Button>
                          </div>
                        </div>

                        {supportsApi && isApiExpanded && (
                          <div className="grid gap-2.5 rounded-md bg-muted/40 p-3 sm:grid-cols-3">
                            {meta.type === "telegram" && (
                              <>
                                <Input
                                  type="password"
                                  value={credsDraft.bot_token ?? ""}
                                  onChange={(e) =>
                                    setDraftCredentials((prev) => ({
                                      ...prev,
                                      telegram: {
                                        ...(prev.telegram ?? {}),
                                        bot_token: e.target.value,
                                      },
                                    }))
                                  }
                                  placeholder="Bot Token (from @BotFather)"
                                  className="h-8 bg-white text-xs"
                                />
                                <Input
                                  value={credsDraft.chat_id ?? ""}
                                  onChange={(e) =>
                                    setDraftCredentials((prev) => ({
                                      ...prev,
                                      telegram: {
                                        ...(prev.telegram ?? {}),
                                        chat_id: e.target.value,
                                      },
                                    }))
                                  }
                                  placeholder="Channel @username or Chat ID"
                                  className="h-8 bg-white text-xs"
                                />
                              </>
                            )}
                            {meta.type === "whatsapp" && (
                              <>
                                <Input
                                  value={credsDraft.phone_number_id ?? ""}
                                  onChange={(e) =>
                                    setDraftCredentials((prev) => ({
                                      ...prev,
                                      whatsapp: {
                                        ...(prev.whatsapp ?? {}),
                                        phone_number_id: e.target.value,
                                      },
                                    }))
                                  }
                                  placeholder="Meta Phone Number ID"
                                  className="h-8 bg-white text-xs"
                                />
                                <Input
                                  type="password"
                                  value={credsDraft.access_token ?? ""}
                                  onChange={(e) =>
                                    setDraftCredentials((prev) => ({
                                      ...prev,
                                      whatsapp: {
                                        ...(prev.whatsapp ?? {}),
                                        access_token: e.target.value,
                                      },
                                    }))
                                  }
                                  placeholder="Cloud API Access Token"
                                  className="h-8 bg-white text-xs"
                                />
                                <Input
                                  value={credsDraft.test_recipient ?? ""}
                                  onChange={(e) =>
                                    setDraftCredentials((prev) => ({
                                      ...prev,
                                      whatsapp: {
                                        ...(prev.whatsapp ?? {}),
                                        test_recipient: e.target.value,
                                      },
                                    }))
                                  }
                                  placeholder="Default recipient (234...)"
                                  className="h-8 bg-white text-xs"
                                />
                              </>
                            )}
                            {meta.type === "facebook" && (
                              <>
                                <Input
                                  value={credsDraft.page_id ?? ""}
                                  onChange={(e) =>
                                    setDraftCredentials((prev) => ({
                                      ...prev,
                                      facebook: {
                                        ...(prev.facebook ?? {}),
                                        page_id: e.target.value,
                                      },
                                    }))
                                  }
                                  placeholder="Facebook Page ID"
                                  className="h-8 bg-white text-xs"
                                />
                                <Input
                                  type="password"
                                  value={credsDraft.access_token ?? ""}
                                  onChange={(e) =>
                                    setDraftCredentials((prev) => ({
                                      ...prev,
                                      facebook: {
                                        ...(prev.facebook ?? {}),
                                        access_token: e.target.value,
                                      },
                                    }))
                                  }
                                  placeholder="Page Access Token"
                                  className="h-8 bg-white text-xs"
                                />
                              </>
                            )}
                          </div>
                        )}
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
                        {pagedSubscribers.map((item) => (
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
                    <PaginationBar
                      page={safeAudiencePage}
                      pageSize={audiencePageSize}
                      total={subscribers.length}
                      onPageChange={setAudiencePage}
                      onPageSizeChange={setAudiencePageSize}
                    />
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

      {studioMode && canUseChannels && (
        <EmailCampaignStudio
          key={`${studioMode}-${storefrontFilter}`}
          mode={studioMode}
          storefronts={storefronts.map((sf) => ({ id: sf.id, name: sf.name }))}
          initialStorefrontId={
            storefrontFilter === "all" ? "" : storefrontFilter
          }
          initialTemplate={hydrateTemplateConfig(
            emailTemplateQuery.data,
            storefronts.find((sf) => sf.id === storefrontFilter)?.name ??
              storefronts[0]?.name,
          )}
          subscribers={subscribersQuery.data?.items ?? []}
          onClose={() => setStudioMode(null)}
          onTemplateSaved={() => {
            void queryClient.invalidateQueries({
              queryKey: ["email-template"],
            });
          }}
          onCampaignCreated={() => {
            void queryClient.invalidateQueries({
              queryKey: ["channel-campaigns"],
            });
          }}
        />
      )}

      {previewCampaign && previewCampaign.html_body && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setPreviewCampaign(null)}
        >
          <div
            className="w-full max-w-3xl rounded-xl border bg-background shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b px-4 py-3">
              <div>
                <h3 className="text-sm font-semibold">
                  {previewCampaign.title}
                </h3>
                {previewCampaign.subject && (
                  <p className="text-xs text-muted-foreground">
                    Subject: {previewCampaign.subject}
                  </p>
                )}
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setPreviewCampaign(null)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <iframe
              srcDoc={previewCampaign.html_body}
              sandbox=""
              title={previewCampaign.title}
              className="h-[560px] w-full bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
}
