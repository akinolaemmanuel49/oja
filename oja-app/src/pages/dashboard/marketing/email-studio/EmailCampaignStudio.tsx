import { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Copy,
  HardDrive,
  Heading1,
  Image as ImageIcon,
  LayoutTemplate,
  Loader2,
  Minus,
  Monitor,
  MousePointerClick,
  Plus,
  Save,
  Send,
  Settings2,
  Smartphone,
  Space,
  Tag,
  Trash2,
  Type,
  Upload,
} from "lucide-react";
import {
  createCampaign,
  dispatchCampaign,
  upsertEmailTemplate,
  type CampaignCategory,
  type ChannelCampaign,
  type ChannelType,
} from "@/api/channels/channels";
import { Button, Input, Label, Textarea, toast } from "@oja/ui";
import { uploadImageToCloudinary } from "@/lib/cloudinaryUpload";
import {
  isGoogleDriveConfigured,
  isGoogleDrivePickerEnabled,
  pickImagesFromGoogleDrive,
} from "@/lib/googleDrivePicker";
import {
  createBlock,
  createDefaultCampaignBlocks,
  downloadSocialCardPng,
  EMAIL_THEME_PRESETS,
  extractCampaignHighlights,
  extractPlainText,
  extractPrimaryCta,
  formatCampaignForPlatform,
  renderEmailToHtml,
  uid,
  type EmailAlign,
  type EmailBlock,
  type EmailBlockType,
  type EmailTemplateConfig,
  type PlatformPayloadsMap,
  type PlatformPostDraft,
  type SocialAspect,
  type SocialChannelType,
} from "./types";
import { PlatformPreviewCanvas } from "./PlatformPreviewCanvas";

interface SubscriberSummary {
  email: string;
  first_name?: string | null;
  last_name?: string | null;
  status: string;
}

interface EmailCampaignStudioProps {
  mode: "campaign" | "template";
  storefronts: { id: string; name: string }[];
  initialStorefrontId: string;
  initialTemplate: EmailTemplateConfig;
  subscribers?: SubscriberSummary[];
  onClose: () => void;
  onTemplateSaved: (saved: EmailTemplateConfig, storefrontId: string) => void;
  onCampaignCreated?: (campaign: ChannelCampaign, dispatched: boolean) => void;
}

type RailTab = "blocks" | "template" | "settings";
type Selection =
  | { kind: "header" }
  | { kind: "footer" }
  | { kind: "block"; id: string };

const BLOCK_CATALOG: {
  type: EmailBlockType;
  label: string;
  description: string;
  icon: typeof Type;
}[] = [
  {
    type: "heading",
    label: "Heading",
    description: "Section title or headline",
    icon: Heading1,
  },
  {
    type: "text",
    label: "Paragraph",
    description: "Rich body copy",
    icon: Type,
  },
  {
    type: "image",
    label: "Image",
    description: "Upload or paste image URL",
    icon: ImageIcon,
  },
  {
    type: "button",
    label: "CTA Button",
    description: "Action link button",
    icon: MousePointerClick,
  },
  {
    type: "promo_code",
    label: "Promo Code",
    description: "Highlighted discount card",
    icon: Tag,
  },
  {
    type: "divider",
    label: "Divider",
    description: "Horizontal separator line",
    icon: Minus,
  },
  {
    type: "spacer",
    label: "Spacer",
    description: "Vertical breathing room",
    icon: Space,
  },
];

const CHANNEL_OPTIONS: { id: ChannelType; label: string }[] = [
  { id: "email", label: "Email" },
  { id: "whatsapp", label: "WhatsApp" },
  { id: "instagram", label: "Instagram" },
  { id: "facebook", label: "Facebook" },
  { id: "telegram", label: "Telegram" },
  { id: "x", label: "X" },
];

export function EmailCampaignStudio({
  mode,
  storefronts,
  initialStorefrontId,
  initialTemplate,
  subscribers = [],
  onClose,
  onTemplateSaved,
  onCampaignCreated,
}: EmailCampaignStudioProps) {
  const [template, setTemplate] = useState<EmailTemplateConfig>(initialTemplate);
  const [blocks, setBlocks] = useState<EmailBlock[]>(() =>
    createDefaultCampaignBlocks(),
  );
  const [selection, setSelection] = useState<Selection>({ kind: "header" });
  const [activeRail, setActiveRail] = useState<RailTab | null>(
    mode === "template" ? "template" : "blocks",
  );
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [draggedBlockId, setDraggedBlockId] = useState<string | null>(null);
  const [dragOverBlockId, setDragOverBlockId] = useState<string | null>(null);

  // Campaign metadata & multi-channel state
  const [storefrontId, setStorefrontId] = useState<string>(initialStorefrontId);
  const [title, setTitle] = useState("Weekend Drop & Exclusive Offer");
  const [subject, setSubject] = useState("Weekend Drop: Fresh Arrivals Inside");
  const [category, setCategory] = useState<CampaignCategory>("promotion");
  const [channels, setChannels] = useState<ChannelType[]>([
    "email",
    "whatsapp",
    "instagram",
  ]);
  const [activeChannel, setActiveChannel] = useState<ChannelType>("email");
  const [platformPayloads, setPlatformPayloads] = useState<PlatformPayloadsMap>(
    () => {
      const starter = createDefaultCampaignBlocks();
      const brand = initialTemplate.header.brandName;
      return {
        whatsapp: formatCampaignForPlatform("whatsapp", "Weekend Drop & Exclusive Offer", starter, brand),
        instagram: formatCampaignForPlatform("instagram", "Weekend Drop & Exclusive Offer", starter, brand),
        facebook: formatCampaignForPlatform("facebook", "Weekend Drop & Exclusive Offer", starter, brand),
        telegram: formatCampaignForPlatform("telegram", "Weekend Drop & Exclusive Offer", starter, brand),
        x: formatCampaignForPlatform("x", "Weekend Drop & Exclusive Offer", starter, brand),
      };
    },
  );
  const [audienceMode, setAudienceMode] = useState<"all" | "selected">("all");
  const [selectedEmails, setSelectedEmails] = useState<string[]>([]);
  const [subscriberSearch, setSubscriberSearch] = useState("");

  // Saving & uploading states
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [templateSavedBadge, setTemplateSavedBadge] = useState(false);
  const [submittingAction, setSubmittingAction] = useState<
    "draft" | "send" | null
  >(null);
  const [uploadingTarget, setUploadingTarget] = useState<string | null>(null);

  const logoFileInputRef = useRef<HTMLInputElement | null>(null);
  const blockFileInputRef = useRef<HTMLInputElement | null>(null);
  const socialFileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedBlock =
    selection.kind === "block"
      ? blocks.find((b) => b.id === selection.id) ?? null
      : null;

  const toggleRail = (tab: RailTab) => {
    setActiveRail((prev) => (prev === tab ? null : tab));
  };

  const addBlock = (type: EmailBlockType, insertAtIndex?: number) => {
    if (mode === "template") {
      toast.info("Switch to Campaign Composer to edit body blocks");
      return;
    }
    const next = createBlock(type);
    setBlocks((prev) => {
      if (
        insertAtIndex === undefined ||
        insertAtIndex < 0 ||
        insertAtIndex > prev.length
      ) {
        return [...prev, next];
      }
      const copy = [...prev];
      copy.splice(insertAtIndex, 0, next);
      return copy;
    });
    setSelection({ kind: "block", id: next.id });
  };

  const updateBlock = (id: string, updater: (b: EmailBlock) => EmailBlock) => {
    setBlocks((prev) => prev.map((b) => (b.id === id ? updater(b) : b)));
  };

  const moveBlock = (id: string, direction: -1 | 1) => {
    setBlocks((prev) => {
      const idx = prev.findIndex((b) => b.id === id);
      if (idx === -1) return prev;
      const targetIdx = idx + direction;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, item);
      return copy;
    });
  };

  const duplicateBlock = (id: string) => {
    setBlocks((prev) => {
      const idx = prev.findIndex((b) => b.id === id);
      if (idx === -1) return prev;
      const clone: EmailBlock = {
        ...prev[idx],
        id: uid(prev[idx].type),
        props: { ...prev[idx].props },
      } as EmailBlock;
      const copy = [...prev];
      copy.splice(idx + 1, 0, clone);
      setSelection({ kind: "block", id: clone.id });
      return copy;
    });
  };

  const deleteBlock = (id: string) => {
    setBlocks((prev) => prev.filter((b) => b.id !== id));
    if (selection.kind === "block" && selection.id === id) {
      setSelection({ kind: "header" });
    }
  };

  const handleDropOnBlock = (targetId: string) => {
    if (!draggedBlockId || draggedBlockId === targetId) {
      setDraggedBlockId(null);
      setDragOverBlockId(null);
      return;
    }
    setBlocks((prev) => {
      const fromIdx = prev.findIndex((b) => b.id === draggedBlockId);
      const toIdx = prev.findIndex((b) => b.id === targetId);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return copy;
    });
    setDraggedBlockId(null);
    setDragOverBlockId(null);
  };

  const handleSaveTemplate = async () => {
    setSavingTemplate(true);
    try {
      await upsertEmailTemplate({
        storefront_id: storefrontId || null,
        name: template.name.trim() || "Default Email Template",
        header_json: template.header as unknown as Record<string, unknown>,
        footer_json: template.footer as unknown as Record<string, unknown>,
        theme_json: template.theme as unknown as Record<string, unknown>,
      });
      onTemplateSaved(template, storefrontId);
      setTemplateSavedBadge(true);
      setTimeout(() => setTemplateSavedBadge(false), 2000);
      toast.success("Email header & footer template saved");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to save email template";
      toast.error(msg);
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleCampaignSubmit = async (dispatchNow: boolean) => {
    if (!title.trim()) {
      toast.error("Please enter a campaign title");
      return;
    }
    if (channels.length === 0) {
      toast.error("Select at least one target channel");
      return;
    }
    if (
      channels.includes("email") &&
      audienceMode === "selected" &&
      selectedEmails.length === 0
    ) {
      toast.error("Select at least one email recipient or switch to All subscribers");
      return;
    }

    setSubmittingAction(dispatchNow ? "send" : "draft");
    try {
      const compiledHtml = renderEmailToHtml(template, blocks, title.trim());
      const plainText = extractPlainText(blocks);
      const primaryCta = extractPrimaryCta(blocks);

      const activeChannelPayloads: Record<string, unknown> = {};
      for (const ch of channels) {
        if (ch !== "email") {
          activeChannelPayloads[ch] =
            platformPayloads[ch] ??
            formatCampaignForPlatform(
              ch,
              title.trim(),
              blocks,
              template.header.brandName,
            );
        }
      }

      const created = await createCampaign({
        storefront_id: storefrontId || undefined,
        title: title.trim(),
        subject: subject.trim() || title.trim(),
        body: plainText,
        html_body: compiledHtml,
        design_json: {
          template,
          blocks,
        },
        channel_payloads: activeChannelPayloads,
        recipient_emails:
          channels.includes("email") && audienceMode === "selected"
            ? selectedEmails
            : undefined,
        category,
        channels,
        cta_label: primaryCta.label,
        cta_url: primaryCta.url,
      });

      let finalCampaign = created;
      if (dispatchNow) {
        finalCampaign = await dispatchCampaign(created.id);
        toast.success(
          channels.includes("email")
            ? `Campaign sent to ${finalCampaign.email_recipients_count} subscriber(s)`
            : "Campaign ready for social sharing",
        );
      } else {
        toast.success("Campaign saved as draft");
      }

      onCampaignCreated?.(finalCampaign, dispatchNow);
      onClose();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to save campaign";
      toast.error(msg);
    } finally {
      setSubmittingAction(null);
    }
  };

  const handleLogoUpload = async (file: File) => {
    setUploadingTarget("logo");
    try {
      const url = await uploadImageToCloudinary(file);
      setTemplate((prev) => ({
        ...prev,
        header: { ...prev.header, logoUrl: url },
      }));
      toast.success("Logo uploaded");
    } catch (err: unknown) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Image upload failed. You can paste an image URL instead.",
      );
    } finally {
      setUploadingTarget(null);
    }
  };

  const handleDrivePick = async (
    target: string,
    onUrl: (url: string) => void,
  ) => {
    setUploadingTarget(target);
    try {
      const urls = await pickImagesFromGoogleDrive({ multiple: false });
      if (urls[0]) {
        onUrl(urls[0]);
        toast.success("Image selected from Google Drive");
      }
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Google Drive upload failed",
      );
    } finally {
      setUploadingTarget(null);
    }
  };

  const handleBlockImageUpload = async (blockId: string, file: File) => {
    setUploadingTarget(blockId);
    try {
      const url = await uploadImageToCloudinary(file);
      updateBlock(blockId, (b) =>
        b.type === "image" ? { ...b, props: { ...b.props, src: url } } : b,
      );
      toast.success("Image uploaded");
    } catch (err: unknown) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Image upload failed. You can paste an image URL instead.",
      );
    } finally {
      setUploadingTarget(null);
    }
  };

  const toggleChannel = (ch: ChannelType) => {
    setChannels((prev) => {
      const next = prev.includes(ch)
        ? prev.filter((c) => c !== ch)
        : [...prev, ch];
      if (!next.includes(activeChannel)) {
        setActiveChannel(next[0] ?? "email");
      }
      return next;
    });
  };

  const getSocialDraft = (platform: SocialChannelType): PlatformPostDraft =>
    platformPayloads[platform] ??
    formatCampaignForPlatform(
      platform,
      title,
      blocks,
      template.header.brandName,
    );

  const updateSocialDraft = (
    platform: SocialChannelType,
    patch: Partial<PlatformPostDraft>,
  ) => {
    setPlatformPayloads((prev) => ({
      ...prev,
      [platform]: {
        ...getSocialDraft(platform),
        ...patch,
      },
    }));
  };

  const handleSocialImageUpload = async (
    platform: SocialChannelType,
    file: File,
  ) => {
    setUploadingTarget(`social-${platform}`);
    try {
      const url = await uploadImageToCloudinary(file);
      updateSocialDraft(platform, { mediaUrl: url });
      toast.success("Image uploaded");
    } catch (err: unknown) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Image upload failed. You can paste an image URL instead.",
      );
    } finally {
      setUploadingTarget(null);
    }
  };

  const activeSubscribers = subscribers.filter(
    (s) => s.status === "subscribed",
  );
  const filteredSubscribers = activeSubscribers.filter((s) => {
    const q = subscriberSearch.trim().toLowerCase();
    if (!q) return true;
    const hay = `${s.email} ${s.first_name ?? ""} ${s.last_name ?? ""}`.toLowerCase();
    return hay.includes(q);
  });

  const { theme, header, footer } = template;
  const canvasWidth = viewport === "desktop" ? theme.contentWidth || 600 : 375;
  const highlights = extractCampaignHighlights(title, blocks);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background text-foreground">
      {/* Top 3-Zone Bar */}
      <header className="h-12 shrink-0 border-b bg-background px-3 flex items-center justify-between gap-3">
        {/* Left: Exit + Mode + Campaign Title */}
        <div className="flex items-center gap-2.5 min-w-0">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="gap-1.5 h-8 px-2.5"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Exit</span>
          </Button>
          <div className="h-4 w-px bg-border" />
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground hidden md:inline">
            Email Studio
          </span>
          {mode === "template" ? (
            <span className="rounded-full bg-primary/10 text-primary px-2.5 py-0.5 text-xs font-medium">
              Header &amp; Footer Template
            </span>
          ) : (
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Campaign title..."
              className="h-8 w-44 sm:w-64 text-sm font-medium bg-muted/40 border-transparent focus:border-input focus:bg-background"
            />
          )}
        </div>

        {/* Center: Channel Switcher / Region Focus + Viewport */}
        <div className="hidden lg:flex items-center gap-2">
          {mode === "campaign" && (
            <div className="flex items-center rounded-lg border bg-muted/40 p-0.5 text-xs">
              {channels.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setActiveChannel(ch)}
                  className={`px-2.5 py-1 rounded-md font-medium capitalize transition-colors ${
                    activeChannel === ch
                      ? "bg-background shadow-sm text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {ch === "x" ? "X" : ch}
                </button>
              ))}
            </div>
          )}

          {(mode === "template" || activeChannel === "email") && (
            <>
              <div className="flex items-center rounded-lg border bg-muted/40 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setSelection({ kind: "header" })}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                    selection.kind === "header"
                      ? "bg-background shadow-sm text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Header
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (mode === "campaign" && blocks.length > 0) {
                      setSelection({ kind: "block", id: blocks[0].id });
                    }
                  }}
                  disabled={mode === "template" || blocks.length === 0}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors disabled:opacity-40 ${
                    selection.kind === "block"
                      ? "bg-background shadow-sm text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Content
                </button>
                <button
                  type="button"
                  onClick={() => setSelection({ kind: "footer" })}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                    selection.kind === "footer"
                      ? "bg-background shadow-sm text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Footer
                </button>
              </div>

              <div className="flex items-center rounded-lg border bg-muted/40 p-0.5">
                <button
                  type="button"
                  onClick={() => setViewport("desktop")}
                  title="Desktop (600px)"
                  className={`p-1.5 rounded-md transition-colors ${
                    viewport === "desktop"
                      ? "bg-background shadow-sm text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewport("mobile")}
                  title="Mobile (375px)"
                  className={`p-1.5 rounded-md transition-colors ${
                    viewport === "mobile"
                      ? "bg-background shadow-sm text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                </button>
              </div>
            </>
          )}
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleSaveTemplate}
            disabled={savingTemplate}
            className="h-8 gap-1.5"
          >
            {savingTemplate ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : templateSavedBadge ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>Save Template</span>
          </Button>

          {mode === "campaign" && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleCampaignSubmit(false)}
                disabled={submittingAction !== null}
                className="h-8 hidden sm:inline-flex"
              >
                {submittingAction === "draft" ? "Saving..." : "Save Draft"}
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => handleCampaignSubmit(true)}
                disabled={submittingAction !== null}
                className="h-8 gap-1.5"
              >
                {submittingAction === "send" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                <span>Send &amp; Share</span>
              </Button>
            </>
          )}
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex-1 flex min-h-0">
        {/* Slim Left Icon Rail */}
        <aside className="w-12 shrink-0 border-r bg-background flex flex-col items-center py-2.5 gap-2">
          <button
            type="button"
            onClick={() => toggleRail("blocks")}
            title="Blocks"
            className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
              activeRail === "blocks"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => toggleRail("template")}
            title="Theme & Template"
            className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
              activeRail === "template"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <LayoutTemplate className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => toggleRail("settings")}
            title="Settings"
            className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
              activeRail === "settings"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <Settings2 className="h-4 w-4" />
          </button>
        </aside>

        {/* Collapsible Left Drawer */}
        {activeRail && (
          <aside className="w-64 shrink-0 border-r bg-background overflow-y-auto p-3.5 space-y-4">
            {activeRail === "blocks" && (
              <>
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Content Blocks
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    {mode === "template"
                      ? "Template mode edits Header & Footer. Open New Campaign to add body blocks."
                      : "Click a block to add it to your email canvas."}
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {BLOCK_CATALOG.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.type}
                        type="button"
                        disabled={mode === "template"}
                        onClick={() => addBlock(item.type)}
                        className="flex items-start gap-2.5 p-2.5 rounded-lg border text-left hover:border-primary/50 hover:bg-muted/40 transition-colors disabled:opacity-45 disabled:pointer-events-none"
                      >
                        <div className="p-1.5 rounded-md bg-muted text-foreground shrink-0">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold">
                            {item.label}
                          </div>
                          <div className="text-[11px] text-muted-foreground truncate">
                            {item.description}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {activeRail === "template" && (
              <>
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Theme Presets
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    Header, footer &amp; theme save independently of campaigns.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {EMAIL_THEME_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        setTemplate((prev) => ({
                          ...prev,
                          theme: { ...preset.theme },
                          header: {
                            ...prev.header,
                            backgroundColor: preset.headerBg,
                            textColor: preset.headerText,
                          },
                          footer: {
                            ...prev.footer,
                            backgroundColor: preset.footerBg,
                            textColor: preset.footerText,
                          },
                        }))
                      }
                      className="p-2 rounded-lg border text-left hover:border-primary transition-colors"
                    >
                      <div className="flex items-center gap-1 mb-1.5">
                        <span
                          className="h-3.5 w-3.5 rounded-full border"
                          style={{ background: preset.headerBg }}
                        />
                        <span
                          className="h-3.5 w-3.5 rounded-full border"
                          style={{ background: preset.theme.surfaceColor }}
                        />
                        <span
                          className="h-3.5 w-3.5 rounded-full border"
                          style={{ background: preset.theme.accentColor }}
                        />
                      </div>
                      <div className="text-xs font-medium">{preset.name}</div>
                    </button>
                  ))}
                </div>

                <div className="space-y-3 pt-2 border-t">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Template Scope</Label>
                    <select
                      value={storefrontId}
                      onChange={(e) => setStorefrontId(e.target.value)}
                      className="w-full h-8 rounded-md border bg-background px-2 text-xs"
                    >
                      <option value="">All storefronts (Default)</option>
                      {storefronts.map((sf) => (
                        <option key={sf.id} value={sf.id}>
                          {sf.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-[11px]">Canvas Bg</Label>
                      <Input
                        type="color"
                        value={theme.backgroundColor}
                        onChange={(e) =>
                          setTemplate((prev) => ({
                            ...prev,
                            theme: {
                              ...prev.theme,
                              backgroundColor: e.target.value,
                            },
                          }))
                        }
                        className="h-8 p-1 cursor-pointer"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px]">Surface Bg</Label>
                      <Input
                        type="color"
                        value={theme.surfaceColor}
                        onChange={(e) =>
                          setTemplate((prev) => ({
                            ...prev,
                            theme: {
                              ...prev.theme,
                              surfaceColor: e.target.value,
                            },
                          }))
                        }
                        className="h-8 p-1 cursor-pointer"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <Label className="text-[11px]">Corner Radius</Label>
                      <span className="text-muted-foreground">
                        {theme.borderRadius}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={24}
                      value={theme.borderRadius}
                      onChange={(e) =>
                        setTemplate((prev) => ({
                          ...prev,
                          theme: {
                            ...prev.theme,
                            borderRadius: Number(e.target.value),
                          },
                        }))
                      }
                      className="w-full"
                    />
                  </div>

                  <div className="space-y-1.5 pt-2 border-t">
                    <label className="flex items-center justify-between text-xs cursor-pointer">
                      <span>Show Header</span>
                      <input
                        type="checkbox"
                        checked={header.enabled}
                        onChange={(e) =>
                          setTemplate((prev) => ({
                            ...prev,
                            header: { ...prev.header, enabled: e.target.checked },
                          }))
                        }
                      />
                    </label>
                    <label className="flex items-center justify-between text-xs cursor-pointer">
                      <span>Show Footer</span>
                      <input
                        type="checkbox"
                        checked={footer.enabled}
                        onChange={(e) =>
                          setTemplate((prev) => ({
                            ...prev,
                            footer: { ...prev.footer, enabled: e.target.checked },
                          }))
                        }
                      />
                    </label>
                  </div>
                </div>
              </>
            )}

            {activeRail === "settings" && (
              <div className="space-y-3.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {mode === "template" ? "Template Settings" : "Campaign Settings"}
                </h3>

                <div className="space-y-1.5">
                  <Label className="text-xs">Template Name</Label>
                  <Input
                    value={template.name}
                    onChange={(e) =>
                      setTemplate((prev) => ({ ...prev, name: e.target.value }))
                    }
                    className="h-8 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Storefront Audience</Label>
                  <select
                    value={storefrontId}
                    onChange={(e) => setStorefrontId(e.target.value)}
                    className="w-full h-8 rounded-md border bg-background px-2 text-xs"
                  >
                    <option value="">All storefronts</option>
                    {storefronts.map((sf) => (
                      <option key={sf.id} value={sf.id}>
                        {sf.name}
                      </option>
                    ))}
                  </select>
                </div>

                {mode === "campaign" && (
                  <>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Email Subject</Label>
                      <Input
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        placeholder="Subject line..."
                        className="h-8 text-xs"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs">Category</Label>
                      <select
                        value={category}
                        onChange={(e) =>
                          setCategory(e.target.value as CampaignCategory)
                        }
                        className="w-full h-8 rounded-md border bg-background px-2 text-xs"
                      >
                        <option value="promotion">Promotion</option>
                        <option value="announcement">Announcement</option>
                        <option value="product_launch">Product Launch</option>
                        <option value="newsletter">Newsletter</option>
                      </select>
                    </div>

                    <div className="space-y-2 pt-1">
                      <Label className="text-xs">Target Channels</Label>
                      <div className="grid grid-cols-2 gap-1.5">
                        {CHANNEL_OPTIONS.map((ch) => {
                          const active = channels.includes(ch.id);
                          return (
                            <button
                              key={ch.id}
                              type="button"
                              onClick={() => toggleChannel(ch.id)}
                              className={`px-2 py-1.5 rounded-md border text-xs font-medium text-left transition-colors ${
                                active
                                  ? "border-primary bg-primary/10 text-primary"
                                  : "text-muted-foreground hover:bg-muted"
                              }`}
                            >
                              {ch.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {channels.includes("email") && (
                      <div className="space-y-2 pt-2 border-t">
                        <Label className="text-xs">Email Recipients</Label>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => setAudienceMode("all")}
                            className={`px-2 py-1.5 rounded-md border text-xs font-medium ${
                              audienceMode === "all"
                                ? "border-primary bg-primary/10 text-primary"
                                : "text-muted-foreground hover:bg-muted"
                            }`}
                          >
                            All ({activeSubscribers.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => setAudienceMode("selected")}
                            className={`px-2 py-1.5 rounded-md border text-xs font-medium ${
                              audienceMode === "selected"
                                ? "border-primary bg-primary/10 text-primary"
                                : "text-muted-foreground hover:bg-muted"
                            }`}
                          >
                            Specific ({selectedEmails.length})
                          </button>
                        </div>
                        {audienceMode === "selected" && (
                          <div className="space-y-1.5 pt-1">
                            <Input
                              value={subscriberSearch}
                              onChange={(e) => setSubscriberSearch(e.target.value)}
                              placeholder="Filter customers..."
                              className="h-7 text-xs"
                            />
                            <div className="max-h-36 overflow-y-auto rounded border divide-y">
                              {filteredSubscribers.length === 0 ? (
                                <div className="p-2 text-[11px] text-muted-foreground">
                                  No subscribed customers found.
                                </div>
                              ) : (
                                filteredSubscribers.map((sub) => {
                                  const checked = selectedEmails.includes(sub.email);
                                  return (
                                    <label
                                      key={sub.email}
                                      className="flex items-center gap-2 px-2 py-1.5 text-[11px] cursor-pointer hover:bg-muted/40"
                                    >
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() =>
                                          setSelectedEmails((prev) =>
                                            checked
                                              ? prev.filter((e) => e !== sub.email)
                                              : [...prev, sub.email],
                                          )
                                        }
                                      />
                                      <span className="truncate">{sub.email}</span>
                                    </label>
                                  );
                                })
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </aside>
        )}

        {/* Center Live WYSIWYG Canvas */}
        <main
          className="flex-1 overflow-auto p-6 sm:p-10 flex justify-center items-start"
          style={{ backgroundColor: theme.backgroundColor }}
        >
          {mode === "campaign" && activeChannel !== "email" ? (
            <PlatformPreviewCanvas
              platform={activeChannel}
              draft={getSocialDraft(activeChannel)}
              brandName={header.brandName}
              logoUrl={header.logoUrl}
              promoCode={highlights.promoCode}
              theme={theme}
              onSyncFromEmail={() => {
                updateSocialDraft(
                  activeChannel,
                  formatCampaignForPlatform(
                    activeChannel,
                    title,
                    blocks,
                    header.brandName,
                  ),
                );
                toast.success(`Synced ${activeChannel} post from email`);
              }}
              onDownloadCard={() =>
                downloadSocialCardPng({
                  brandName: header.brandName,
                  headline: highlights.headline,
                  body: highlights.body,
                  promoCode: highlights.promoCode,
                  accentColor: theme.accentColor,
                  bgColor: theme.surfaceColor,
                  textColor: theme.textColor,
                  aspect: getSocialDraft(activeChannel).aspect,
                  filename: `${activeChannel}-campaign`,
                })
              }
            />
          ) : (
          <div
            className="w-full shadow-lg border border-black/10 transition-all duration-200 overflow-hidden"
            style={{
              maxWidth: `${canvasWidth}px`,
              backgroundColor: theme.surfaceColor,
              color: theme.textColor,
              fontFamily: theme.fontFamily,
              borderRadius: `${theme.borderRadius}px`,
            }}
          >
            {/* Header Region */}
            {header.enabled ? (
              <div
                onClick={() => setSelection({ kind: "header" })}
                className={`relative group cursor-pointer transition-all ${
                  selection.kind === "header"
                    ? "ring-2 ring-primary ring-inset"
                    : "hover:ring-1 hover:ring-primary/50 hover:ring-inset"
                }`}
                style={{
                  backgroundColor: header.backgroundColor,
                  color: header.textColor,
                  padding: `${header.paddingY}px 28px`,
                  textAlign: header.align,
                  borderBottom: header.showDivider
                    ? "1px solid #e5e7eb"
                    : undefined,
                }}
              >
                <span className="absolute top-1.5 left-2 z-10 rounded bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                  Header
                </span>
                {header.logoUrl && (
                  <div
                    className={
                      header.brandName || header.tagline ? "mb-2.5" : ""
                    }
                  >
                    <img
                      src={header.logoUrl}
                      alt={header.brandName || "Brand logo"}
                      style={{ height: `${header.logoHeight}px` }}
                      className="inline-block max-w-full object-contain"
                    />
                  </div>
                )}
                {header.brandName && (
                  <div className="text-xl font-bold tracking-tight">
                    {header.brandName}
                  </div>
                )}
                {header.tagline && (
                  <div className="text-xs opacity-75 mt-1">{header.tagline}</div>
                )}
              </div>
            ) : (
              <div
                onClick={() => setSelection({ kind: "header" })}
                className="px-6 py-2.5 text-center text-xs text-muted-foreground border-b border-dashed cursor-pointer hover:bg-muted/40"
              >
                Header hidden — click to enable
              </div>
            )}

            {/* Body Region */}
            <div className="p-7 space-y-3">
              {mode === "template" ? (
                <div className="rounded-lg border border-dashed border-muted-foreground/30 p-8 text-center space-y-2 opacity-75">
                  <div className="text-sm font-semibold">
                    Campaign Body Area
                  </div>
                  <p className="text-xs max-w-xs mx-auto">
                    Your saved Header and Footer automatically wrap every new
                    email campaign. Click Header or Footer to customize them.
                  </p>
                </div>
              ) : (
                <>
                  {blocks.length === 0 && (
                    <div className="rounded-lg border border-dashed p-8 text-center text-xs text-muted-foreground">
                      No content blocks yet. Add one from the left panel or
                      below.
                    </div>
                  )}

                  {blocks.map((block, idx) => {
                    const isSelected =
                      selection.kind === "block" && selection.id === block.id;
                    const isEditing = editingBlockId === block.id;
                    const isDragOver = dragOverBlockId === block.id;

                    return (
                      <div
                        key={block.id}
                        draggable={!isEditing}
                        onDragStart={() => setDraggedBlockId(block.id)}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragOverBlockId(block.id);
                        }}
                        onDragLeave={() => setDragOverBlockId(null)}
                        onDrop={() => handleDropOnBlock(block.id)}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelection({ kind: "block", id: block.id });
                        }}
                        className={`relative group rounded-md transition-all ${
                          isSelected
                            ? "ring-2 ring-primary ring-offset-2"
                            : "hover:ring-1 hover:ring-primary/40 hover:ring-offset-2"
                        } ${isDragOver ? "border-t-2 border-primary pt-1" : ""}`}
                      >
                        {/* Floating block actions */}
                        {isSelected && (
                          <div className="absolute -top-7 right-0 z-20 flex items-center gap-0.5 rounded-md border bg-background px-1 py-0.5 shadow-sm">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                moveBlock(block.id, -1);
                              }}
                              disabled={idx === 0}
                              title="Move up"
                              className="p-1 text-muted-foreground hover:text-foreground disabled:opacity-30"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                moveBlock(block.id, 1);
                              }}
                              disabled={idx === blocks.length - 1}
                              title="Move down"
                              className="p-1 text-muted-foreground hover:text-foreground disabled:opacity-30"
                            >
                              <ArrowDown className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                duplicateBlock(block.id);
                              }}
                              title="Duplicate"
                              className="p-1 text-muted-foreground hover:text-foreground"
                            >
                              <Copy className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteBlock(block.id);
                              }}
                              title="Delete"
                              className="p-1 text-destructive hover:opacity-80"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        )}

                        {/* Block Renderer */}
                        {block.type === "heading" && (
                          <div
                            style={{ textAlign: block.props.align }}
                            onDoubleClick={() => setEditingBlockId(block.id)}
                          >
                            {isEditing ? (
                              <Input
                                autoFocus
                                value={block.props.text}
                                onChange={(e) =>
                                  updateBlock(block.id, (b) =>
                                    b.type === "heading"
                                      ? {
                                          ...b,
                                          props: {
                                            ...b.props,
                                            text: e.target.value,
                                          },
                                        }
                                      : b,
                                  )
                                }
                                onBlur={() => setEditingBlockId(null)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") setEditingBlockId(null);
                                }}
                                className="font-bold text-lg"
                              />
                            ) : (
                              <div
                                style={{
                                  color: block.props.color,
                                  fontSize:
                                    block.props.level === "h1"
                                      ? 24
                                      : block.props.level === "h2"
                                        ? 20
                                        : 17,
                                }}
                                className="font-bold leading-snug cursor-text"
                              >
                                {block.props.text}
                              </div>
                            )}
                          </div>
                        )}

                        {block.type === "text" && (
                          <div
                            style={{ textAlign: block.props.align }}
                            onDoubleClick={() => setEditingBlockId(block.id)}
                          >
                            {isEditing ? (
                              <Textarea
                                autoFocus
                                rows={4}
                                value={block.props.text}
                                onChange={(e) =>
                                  updateBlock(block.id, (b) =>
                                    b.type === "text"
                                      ? {
                                          ...b,
                                          props: {
                                            ...b.props,
                                            text: e.target.value,
                                          },
                                        }
                                      : b,
                                  )
                                }
                                onBlur={() => setEditingBlockId(null)}
                                className="text-sm"
                              />
                            ) : (
                              <div
                                style={{
                                  color: block.props.color,
                                  fontSize: `${block.props.fontSize}px`,
                                }}
                                className="leading-relaxed whitespace-pre-wrap cursor-text"
                              >
                                {block.props.text}
                              </div>
                            )}
                          </div>
                        )}

                        {block.type === "image" && (
                          <div style={{ textAlign: block.props.align }}>
                            {block.props.src ? (
                              <img
                                src={block.props.src}
                                alt={block.props.alt}
                                style={{
                                  width: `${block.props.widthPercent}%`,
                                  borderRadius: `${block.props.borderRadius}px`,
                                }}
                                className="inline-block max-w-full h-auto"
                              />
                            ) : (
                              <div className="rounded-lg border border-dashed bg-muted/40 py-10 px-4 text-center text-xs text-muted-foreground">
                                <ImageIcon className="h-6 w-6 mx-auto mb-1.5 opacity-60" />
                                Select this block to upload or paste an image URL
                              </div>
                            )}
                            {block.props.caption && (
                              <div
                                className="text-xs mt-1.5"
                                style={{ color: theme.mutedColor }}
                              >
                                {block.props.caption}
                              </div>
                            )}
                          </div>
                        )}

                        {block.type === "button" && (
                          <div
                            style={{ textAlign: block.props.align }}
                            onDoubleClick={() => setEditingBlockId(block.id)}
                          >
                            {isEditing ? (
                              <Input
                                autoFocus
                                value={block.props.label}
                                onChange={(e) =>
                                  updateBlock(block.id, (b) =>
                                    b.type === "button"
                                      ? {
                                          ...b,
                                          props: {
                                            ...b.props,
                                            label: e.target.value,
                                          },
                                        }
                                      : b,
                                  )
                                }
                                onBlur={() => setEditingBlockId(null)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") setEditingBlockId(null);
                                }}
                                className="w-48 inline-block"
                              />
                            ) : (
                              <span
                                style={{
                                  backgroundColor: block.props.backgroundColor,
                                  color: block.props.textColor,
                                  borderRadius: `${block.props.borderRadius}px`,
                                  display: block.props.fullWidth
                                    ? "block"
                                    : "inline-block",
                                }}
                                className="px-6 py-3 text-sm font-semibold text-center select-none"
                              >
                                {block.props.label}
                              </span>
                            )}
                          </div>
                        )}

                        {block.type === "promo_code" && (
                          <div
                            style={{
                              backgroundColor: block.props.backgroundColor,
                              borderColor: block.props.borderColor,
                              color: block.props.textColor,
                            }}
                            className="rounded-xl border-2 border-dashed px-5 py-4 text-center"
                          >
                            {block.props.badge && (
                              <div className="text-[11px] font-bold uppercase tracking-widest opacity-70 mb-1">
                                {block.props.badge}
                              </div>
                            )}
                            <div className="text-xl font-extrabold tracking-widest font-mono">
                              {block.props.code}
                            </div>
                            {block.props.description && (
                              <div className="text-xs opacity-80 mt-1">
                                {block.props.description}
                              </div>
                            )}
                          </div>
                        )}

                        {block.type === "divider" && (
                          <div style={{ padding: `${block.props.marginY}px 0` }}>
                            <div
                              style={{
                                borderTop: `${block.props.thickness}px solid ${block.props.color}`,
                              }}
                            />
                          </div>
                        )}

                        {block.type === "spacer" && (
                          <div
                            style={{ height: `${block.props.height}px` }}
                            className="flex items-center justify-center text-[10px] text-muted-foreground/50"
                          >
                            Spacer ({block.props.height}px)
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Quick Insert Bar */}
                  <div className="pt-3 flex flex-wrap items-center justify-center gap-1.5 border-t border-dashed">
                    <span className="text-[11px] text-muted-foreground mr-1">
                      Quick add:
                    </span>
                    {(["text", "image", "button", "promo_code"] as EmailBlockType[]).map(
                      (t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => addBlock(t)}
                          className="rounded-full border px-2.5 py-0.5 text-[11px] font-medium hover:bg-muted transition-colors"
                        >
                          + {t.replace("_", " ")}
                        </button>
                      ),
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Footer Region */}
            {footer.enabled ? (
              <div
                onClick={() => setSelection({ kind: "footer" })}
                className={`relative group cursor-pointer border-t border-gray-200 transition-all ${
                  selection.kind === "footer"
                    ? "ring-2 ring-primary ring-inset"
                    : "hover:ring-1 hover:ring-primary/50 hover:ring-inset"
                }`}
                style={{
                  backgroundColor: footer.backgroundColor,
                  color: footer.textColor,
                  padding: `${footer.paddingY}px 28px`,
                  textAlign: footer.align,
                }}
              >
                <span className="absolute top-1.5 left-2 z-10 rounded bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                  Footer
                </span>
                {footer.socialLinks.length > 0 && (
                  <div className="flex flex-wrap gap-3 justify-center mb-2.5">
                    {footer.socialLinks.map((s) => (
                      <span
                        key={s.id}
                        className="text-xs underline opacity-90"
                      >
                        {s.label}
                      </span>
                    ))}
                  </div>
                )}
                {footer.companyName && (
                  <div className="text-xs font-semibold">
                    {footer.companyName}
                  </div>
                )}
                {footer.address && (
                  <div className="text-[11px] opacity-80 mt-0.5">
                    {footer.address}
                  </div>
                )}
                {footer.unsubscribeText && (
                  <div className="text-[11px] opacity-70 mt-1.5">
                    {footer.unsubscribeText}
                  </div>
                )}
              </div>
            ) : (
              <div
                onClick={() => setSelection({ kind: "footer" })}
                className="px-6 py-2.5 text-center text-xs text-muted-foreground border-t border-dashed cursor-pointer hover:bg-muted/40"
              >
                Footer hidden — click to enable
              </div>
            )}
          </div>
          )}
        </main>

        {/* Contextual Right Inspector */}
        <aside className="w-72 shrink-0 border-l bg-background overflow-y-auto p-4 space-y-4">
          {mode === "campaign" && activeChannel !== "email" ? (
            (() => {
              const draft = getSocialDraft(activeChannel);
              return (
                <div className="space-y-3.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {activeChannel} Post Inspector
                  </h3>

                  <div className="space-y-1.5">
                    <Label className="text-xs">Post Copy</Label>
                    <Textarea
                      rows={6}
                      value={draft.text}
                      onChange={(e) =>
                        updateSocialDraft(activeChannel, { text: e.target.value })
                      }
                      className="text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">Media Image URL or Upload</Label>
                    <div className="flex gap-1.5">
                      <Input
                        value={draft.mediaUrl}
                        onChange={(e) =>
                          updateSocialDraft(activeChannel, {
                            mediaUrl: e.target.value,
                          })
                        }
                        placeholder="https://..."
                        className="h-8 text-xs"
                      />
                      <input
                        ref={socialFileInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleSocialImageUpload(activeChannel, f);
                          e.target.value = "";
                        }}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => socialFileInputRef.current?.click()}
                        disabled={uploadingTarget === `social-${activeChannel}`}
                        className="h-8 px-2.5 shrink-0"
                        title="Upload image"
                      >
                        {uploadingTarget === `social-${activeChannel}` ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Upload className="h-3.5 w-3.5" />
                        )}
                      </Button>
                      {isGoogleDrivePickerEnabled() && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            void handleDrivePick(`social-${activeChannel}`, (url) =>
                              updateSocialDraft(activeChannel, { mediaUrl: url }),
                            )
                          }
                          disabled={
                            !isGoogleDriveConfigured() ||
                            uploadingTarget === `social-${activeChannel}`
                          }
                          className="h-8 px-2.5 shrink-0"
                          title="Pick from Google Drive"
                        >
                          <HardDrive className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">Card Aspect Ratio</Label>
                    <div className="grid grid-cols-3 gap-1">
                      {(["square", "landscape", "portrait"] as SocialAspect[]).map(
                        (asp) => (
                          <button
                            key={asp}
                            type="button"
                            onClick={() =>
                              updateSocialDraft(activeChannel, { aspect: asp })
                            }
                            className={`py-1 rounded border text-xs capitalize ${
                              draft.aspect === asp
                                ? "border-primary bg-primary/10 text-primary font-medium"
                                : "text-muted-foreground hover:bg-muted"
                            }`}
                          >
                            {asp}
                          </button>
                        ),
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">Link URL</Label>
                    <Input
                      value={draft.ctaUrl}
                      onChange={(e) =>
                        updateSocialDraft(activeChannel, {
                          ctaUrl: e.target.value,
                        })
                      }
                      placeholder="https://..."
                      className="h-8 text-xs"
                    />
                  </div>

                  {activeChannel !== "whatsapp" &&
                    activeChannel !== "telegram" && (
                      <div className="space-y-1.5">
                        <Label className="text-xs">Hashtags</Label>
                        <Input
                          value={draft.hashtags}
                          onChange={(e) =>
                            updateSocialDraft(activeChannel, {
                              hashtags: e.target.value,
                            })
                          }
                          placeholder="#oja #newarrivals"
                          className="h-8 text-xs"
                        />
                      </div>
                    )}

                  {activeChannel === "whatsapp" && (
                    <div className="space-y-1.5">
                      <Label className="text-xs">
                        Recipient Phone Numbers (optional, Cloud API)
                      </Label>
                      <Input
                        value={draft.recipientPhones ?? ""}
                        onChange={(e) =>
                          updateSocialDraft(activeChannel, {
                            recipientPhones: e.target.value,
                          })
                        }
                        placeholder="2348012345678, 2348098765432"
                        className="h-8 text-xs"
                      />
                    </div>
                  )}
                </div>
              );
            })()
          ) : (
            <>
          {selection.kind === "header" && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Header Inspector
                </h3>
                <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={header.enabled}
                    onChange={(e) =>
                      setTemplate((prev) => ({
                        ...prev,
                        header: { ...prev.header, enabled: e.target.checked },
                      }))
                    }
                  />
                  <span>Enabled</span>
                </label>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Logo Image</Label>
                <div className="flex gap-1.5">
                  <Input
                    value={header.logoUrl}
                    onChange={(e) =>
                      setTemplate((prev) => ({
                        ...prev,
                        header: { ...prev.header, logoUrl: e.target.value },
                      }))
                    }
                    placeholder="https://..."
                    className="h-8 text-xs"
                  />
                  <input
                    ref={logoFileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleLogoUpload(f);
                      e.target.value = "";
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => logoFileInputRef.current?.click()}
                    disabled={uploadingTarget === "logo"}
                    className="h-8 px-2.5 shrink-0"
                    title="Upload logo"
                  >
                    {uploadingTarget === "logo" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                  </Button>
                  {isGoogleDrivePickerEnabled() && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        void handleDrivePick("logo", (url) =>
                          setTemplate((prev) => ({
                            ...prev,
                            header: { ...prev.header, logoUrl: url },
                          })),
                        )
                      }
                      disabled={
                        !isGoogleDriveConfigured() || uploadingTarget === "logo"
                      }
                      className="h-8 px-2.5 shrink-0"
                      title="Pick logo from Google Drive"
                    >
                      <HardDrive className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <Label className="text-[11px]">Logo Height</Label>
                  <span className="text-muted-foreground">
                    {header.logoHeight}px
                  </span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={96}
                  value={header.logoHeight}
                  onChange={(e) =>
                    setTemplate((prev) => ({
                      ...prev,
                      header: {
                        ...prev.header,
                        logoHeight: Number(e.target.value),
                      },
                    }))
                  }
                  className="w-full"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Brand Name</Label>
                <Input
                  value={header.brandName}
                  onChange={(e) =>
                    setTemplate((prev) => ({
                      ...prev,
                      header: { ...prev.header, brandName: e.target.value },
                    }))
                  }
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Tagline</Label>
                <Input
                  value={header.tagline}
                  onChange={(e) =>
                    setTemplate((prev) => ({
                      ...prev,
                      header: { ...prev.header, tagline: e.target.value },
                    }))
                  }
                  className="h-8 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-[11px]">Background</Label>
                  <Input
                    type="color"
                    value={header.backgroundColor}
                    onChange={(e) =>
                      setTemplate((prev) => ({
                        ...prev,
                        header: {
                          ...prev.header,
                          backgroundColor: e.target.value,
                        },
                      }))
                    }
                    className="h-8 p-1 cursor-pointer"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Text Color</Label>
                  <Input
                    type="color"
                    value={header.textColor}
                    onChange={(e) =>
                      setTemplate((prev) => ({
                        ...prev,
                        header: { ...prev.header, textColor: e.target.value },
                      }))
                    }
                    className="h-8 p-1 cursor-pointer"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Alignment</Label>
                <div className="grid grid-cols-3 gap-1">
                  {(["left", "center", "right"] as EmailAlign[]).map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() =>
                        setTemplate((prev) => ({
                          ...prev,
                          header: { ...prev.header, align: a },
                        }))
                      }
                      className={`py-1 rounded border text-xs capitalize ${
                        header.align === a
                          ? "border-primary bg-primary/10 text-primary font-medium"
                          : "text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {a}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <Label className="text-[11px]">Vertical Padding</Label>
                  <span className="text-muted-foreground">
                    {header.paddingY}px
                  </span>
                </div>
                <input
                  type="range"
                  min={8}
                  max={48}
                  value={header.paddingY}
                  onChange={(e) =>
                    setTemplate((prev) => ({
                      ...prev,
                      header: {
                        ...prev.header,
                        paddingY: Number(e.target.value),
                      },
                    }))
                  }
                  className="w-full"
                />
              </div>

              <label className="flex items-center justify-between text-xs cursor-pointer pt-1">
                <span>Bottom Divider</span>
                <input
                  type="checkbox"
                  checked={header.showDivider}
                  onChange={(e) =>
                    setTemplate((prev) => ({
                      ...prev,
                      header: {
                        ...prev.header,
                        showDivider: e.target.checked,
                      },
                    }))
                  }
                />
              </label>
            </div>
          )}

          {selection.kind === "footer" && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Footer Inspector
                </h3>
                <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={footer.enabled}
                    onChange={(e) =>
                      setTemplate((prev) => ({
                        ...prev,
                        footer: { ...prev.footer, enabled: e.target.checked },
                      }))
                    }
                  />
                  <span>Enabled</span>
                </label>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Company / Store Name</Label>
                <Input
                  value={footer.companyName}
                  onChange={(e) =>
                    setTemplate((prev) => ({
                      ...prev,
                      footer: { ...prev.footer, companyName: e.target.value },
                    }))
                  }
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Address / Location</Label>
                <Input
                  value={footer.address}
                  onChange={(e) =>
                    setTemplate((prev) => ({
                      ...prev,
                      footer: { ...prev.footer, address: e.target.value },
                    }))
                  }
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Unsubscribe / Legal Note</Label>
                <Textarea
                  rows={2}
                  value={footer.unsubscribeText}
                  onChange={(e) =>
                    setTemplate((prev) => ({
                      ...prev,
                      footer: {
                        ...prev.footer,
                        unsubscribeText: e.target.value,
                      },
                    }))
                  }
                  className="text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-[11px]">Background</Label>
                  <Input
                    type="color"
                    value={footer.backgroundColor}
                    onChange={(e) =>
                      setTemplate((prev) => ({
                        ...prev,
                        footer: {
                          ...prev.footer,
                          backgroundColor: e.target.value,
                        },
                      }))
                    }
                    className="h-8 p-1 cursor-pointer"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Text Color</Label>
                  <Input
                    type="color"
                    value={footer.textColor}
                    onChange={(e) =>
                      setTemplate((prev) => ({
                        ...prev,
                        footer: { ...prev.footer, textColor: e.target.value },
                      }))
                    }
                    className="h-8 p-1 cursor-pointer"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Alignment</Label>
                <div className="grid grid-cols-3 gap-1">
                  {(["left", "center", "right"] as EmailAlign[]).map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() =>
                        setTemplate((prev) => ({
                          ...prev,
                          footer: { ...prev.footer, align: a },
                        }))
                      }
                      className={`py-1 rounded border text-xs capitalize ${
                        footer.align === a
                          ? "border-primary bg-primary/10 text-primary font-medium"
                          : "text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {a}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t">
                <div className="flex items-center justify-between">
                  <Label className="text-xs">Social Links</Label>
                  <button
                    type="button"
                    onClick={() =>
                      setTemplate((prev) => ({
                        ...prev,
                        footer: {
                          ...prev.footer,
                          socialLinks: [
                            ...prev.footer.socialLinks,
                            { id: uid("soc"), label: "Website", url: "https://" },
                          ],
                        },
                      }))
                    }
                    className="text-xs text-primary hover:underline"
                  >
                    + Add
                  </button>
                </div>
                {footer.socialLinks.map((link) => (
                  <div key={link.id} className="flex gap-1.5 items-center">
                    <Input
                      value={link.label}
                      onChange={(e) =>
                        setTemplate((prev) => ({
                          ...prev,
                          footer: {
                            ...prev.footer,
                            socialLinks: prev.footer.socialLinks.map((s) =>
                              s.id === link.id
                                ? { ...s, label: e.target.value }
                                : s,
                            ),
                          },
                        }))
                      }
                      placeholder="Label"
                      className="h-7 text-xs w-24"
                    />
                    <Input
                      value={link.url}
                      onChange={(e) =>
                        setTemplate((prev) => ({
                          ...prev,
                          footer: {
                            ...prev.footer,
                            socialLinks: prev.footer.socialLinks.map((s) =>
                              s.id === link.id
                                ? { ...s, url: e.target.value }
                                : s,
                            ),
                          },
                        }))
                      }
                      placeholder="https://..."
                      className="h-7 text-xs flex-1"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setTemplate((prev) => ({
                          ...prev,
                          footer: {
                            ...prev.footer,
                            socialLinks: prev.footer.socialLinks.filter(
                              (s) => s.id !== link.id,
                            ),
                          },
                        }))
                      }
                      className="text-destructive p-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {selection.kind === "block" && selectedBlock && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {selectedBlock.type.replace("_", " ")} Inspector
                </h3>
                <button
                  type="button"
                  onClick={() => deleteBlock(selectedBlock.id)}
                  className="text-xs text-destructive hover:underline"
                >
                  Delete
                </button>
              </div>

              {selectedBlock.type === "heading" && (
                <>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Heading Text</Label>
                    <Input
                      value={selectedBlock.props.text}
                      onChange={(e) =>
                        updateBlock(selectedBlock.id, (b) =>
                          b.type === "heading"
                            ? { ...b, props: { ...b.props, text: e.target.value } }
                            : b,
                        )
                      }
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Size</Label>
                    <div className="grid grid-cols-3 gap-1">
                      {(["h1", "h2", "h3"] as const).map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() =>
                            updateBlock(selectedBlock.id, (b) =>
                              b.type === "heading"
                                ? { ...b, props: { ...b.props, level: lvl } }
                                : b,
                            )
                          }
                          className={`py-1 rounded border text-xs uppercase ${
                            selectedBlock.props.level === lvl
                              ? "border-primary bg-primary/10 text-primary font-medium"
                              : "text-muted-foreground"
                          }`}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-[11px]">Color</Label>
                      <Input
                        type="color"
                        value={selectedBlock.props.color}
                        onChange={(e) =>
                          updateBlock(selectedBlock.id, (b) =>
                            b.type === "heading"
                              ? {
                                  ...b,
                                  props: { ...b.props, color: e.target.value },
                                }
                              : b,
                          )
                        }
                        className="h-8 p-1 cursor-pointer"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px]">Align</Label>
                      <select
                        value={selectedBlock.props.align}
                        onChange={(e) =>
                          updateBlock(selectedBlock.id, (b) =>
                            b.type === "heading"
                              ? {
                                  ...b,
                                  props: {
                                    ...b.props,
                                    align: e.target.value as EmailAlign,
                                  },
                                }
                              : b,
                          )
                        }
                        className="w-full h-8 rounded-md border bg-background px-2 text-xs"
                      >
                        <option value="left">Left</option>
                        <option value="center">Center</option>
                        <option value="right">Right</option>
                      </select>
                    </div>
                  </div>
                </>
              )}

              {selectedBlock.type === "text" && (
                <>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Body Text</Label>
                    <Textarea
                      rows={5}
                      value={selectedBlock.props.text}
                      onChange={(e) =>
                        updateBlock(selectedBlock.id, (b) =>
                          b.type === "text"
                            ? { ...b, props: { ...b.props, text: e.target.value } }
                            : b,
                        )
                      }
                      className="text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <Label className="text-[11px]">Font Size</Label>
                      <span className="text-muted-foreground">
                        {selectedBlock.props.fontSize}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={12}
                      max={22}
                      value={selectedBlock.props.fontSize}
                      onChange={(e) =>
                        updateBlock(selectedBlock.id, (b) =>
                          b.type === "text"
                            ? {
                                ...b,
                                props: {
                                  ...b.props,
                                  fontSize: Number(e.target.value),
                                },
                              }
                            : b,
                        )
                      }
                      className="w-full"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-[11px]">Color</Label>
                      <Input
                        type="color"
                        value={selectedBlock.props.color}
                        onChange={(e) =>
                          updateBlock(selectedBlock.id, (b) =>
                            b.type === "text"
                              ? {
                                  ...b,
                                  props: { ...b.props, color: e.target.value },
                                }
                              : b,
                          )
                        }
                        className="h-8 p-1 cursor-pointer"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px]">Align</Label>
                      <select
                        value={selectedBlock.props.align}
                        onChange={(e) =>
                          updateBlock(selectedBlock.id, (b) =>
                            b.type === "text"
                              ? {
                                  ...b,
                                  props: {
                                    ...b.props,
                                    align: e.target.value as EmailAlign,
                                  },
                                }
                              : b,
                          )
                        }
                        className="w-full h-8 rounded-md border bg-background px-2 text-xs"
                      >
                        <option value="left">Left</option>
                        <option value="center">Center</option>
                        <option value="right">Right</option>
                      </select>
                    </div>
                  </div>
                </>
              )}

              {selectedBlock.type === "image" && (
                <>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Image URL or Upload</Label>
                    <div className="flex gap-1.5">
                      <Input
                        value={selectedBlock.props.src}
                        onChange={(e) =>
                          updateBlock(selectedBlock.id, (b) =>
                            b.type === "image"
                              ? { ...b, props: { ...b.props, src: e.target.value } }
                              : b,
                          )
                        }
                        placeholder="https://..."
                        className="h-8 text-xs"
                      />
                      <input
                        ref={blockFileInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleBlockImageUpload(selectedBlock.id, f);
                          e.target.value = "";
                        }}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => blockFileInputRef.current?.click()}
                        disabled={uploadingTarget === selectedBlock.id}
                        className="h-8 px-2.5 shrink-0"
                        title="Upload image"
                      >
                        {uploadingTarget === selectedBlock.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Upload className="h-3.5 w-3.5" />
                        )}
                      </Button>
                      {isGoogleDrivePickerEnabled() && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            void handleDrivePick(selectedBlock.id, (url) =>
                              updateBlock(selectedBlock.id, (b) =>
                                b.type === "image"
                                  ? { ...b, props: { ...b.props, src: url } }
                                  : b,
                              ),
                            )
                          }
                          disabled={
                            !isGoogleDriveConfigured() ||
                            uploadingTarget === selectedBlock.id
                          }
                          className="h-8 px-2.5 shrink-0"
                          title="Pick image from Google Drive"
                        >
                          <HardDrive className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Alt Text</Label>
                    <Input
                      value={selectedBlock.props.alt}
                      onChange={(e) =>
                        updateBlock(selectedBlock.id, (b) =>
                          b.type === "image"
                            ? { ...b, props: { ...b.props, alt: e.target.value } }
                            : b,
                        )
                      }
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Caption (optional)</Label>
                    <Input
                      value={selectedBlock.props.caption}
                      onChange={(e) =>
                        updateBlock(selectedBlock.id, (b) =>
                          b.type === "image"
                            ? {
                                ...b,
                                props: { ...b.props, caption: e.target.value },
                              }
                            : b,
                        )
                      }
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Click-through Link</Label>
                    <Input
                      value={selectedBlock.props.linkUrl}
                      onChange={(e) =>
                        updateBlock(selectedBlock.id, (b) =>
                          b.type === "image"
                            ? {
                                ...b,
                                props: { ...b.props, linkUrl: e.target.value },
                              }
                            : b,
                        )
                      }
                      placeholder="https://..."
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <Label className="text-[11px]">Width</Label>
                      <span className="text-muted-foreground">
                        {selectedBlock.props.widthPercent}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={25}
                      max={100}
                      value={selectedBlock.props.widthPercent}
                      onChange={(e) =>
                        updateBlock(selectedBlock.id, (b) =>
                          b.type === "image"
                            ? {
                                ...b,
                                props: {
                                  ...b.props,
                                  widthPercent: Number(e.target.value),
                                },
                              }
                            : b,
                        )
                      }
                      className="w-full"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <Label className="text-[11px]">Corner Radius</Label>
                      <span className="text-muted-foreground">
                        {selectedBlock.props.borderRadius}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={24}
                      value={selectedBlock.props.borderRadius}
                      onChange={(e) =>
                        updateBlock(selectedBlock.id, (b) =>
                          b.type === "image"
                            ? {
                                ...b,
                                props: {
                                  ...b.props,
                                  borderRadius: Number(e.target.value),
                                },
                              }
                            : b,
                        )
                      }
                      className="w-full"
                    />
                  </div>
                </>
              )}

              {selectedBlock.type === "button" && (
                <>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Button Label</Label>
                    <Input
                      value={selectedBlock.props.label}
                      onChange={(e) =>
                        updateBlock(selectedBlock.id, (b) =>
                          b.type === "button"
                            ? {
                                ...b,
                                props: { ...b.props, label: e.target.value },
                              }
                            : b,
                        )
                      }
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Destination URL</Label>
                    <Input
                      value={selectedBlock.props.url}
                      onChange={(e) =>
                        updateBlock(selectedBlock.id, (b) =>
                          b.type === "button"
                            ? { ...b, props: { ...b.props, url: e.target.value } }
                            : b,
                        )
                      }
                      placeholder="https://..."
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-[11px]">Button Bg</Label>
                      <Input
                        type="color"
                        value={selectedBlock.props.backgroundColor}
                        onChange={(e) =>
                          updateBlock(selectedBlock.id, (b) =>
                            b.type === "button"
                              ? {
                                  ...b,
                                  props: {
                                    ...b.props,
                                    backgroundColor: e.target.value,
                                  },
                                }
                              : b,
                          )
                        }
                        className="h-8 p-1 cursor-pointer"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px]">Text Color</Label>
                      <Input
                        type="color"
                        value={selectedBlock.props.textColor}
                        onChange={(e) =>
                          updateBlock(selectedBlock.id, (b) =>
                            b.type === "button"
                              ? {
                                  ...b,
                                  props: {
                                    ...b.props,
                                    textColor: e.target.value,
                                  },
                                }
                              : b,
                          )
                        }
                        className="h-8 p-1 cursor-pointer"
                      />
                    </div>
                  </div>
                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span>Full Width</span>
                    <input
                      type="checkbox"
                      checked={selectedBlock.props.fullWidth}
                      onChange={(e) =>
                        updateBlock(selectedBlock.id, (b) =>
                          b.type === "button"
                            ? {
                                ...b,
                                props: {
                                  ...b.props,
                                  fullWidth: e.target.checked,
                                },
                              }
                            : b,
                        )
                      }
                    />
                  </label>
                </>
              )}

              {selectedBlock.type === "promo_code" && (
                <>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Badge</Label>
                    <Input
                      value={selectedBlock.props.badge}
                      onChange={(e) =>
                        updateBlock(selectedBlock.id, (b) =>
                          b.type === "promo_code"
                            ? {
                                ...b,
                                props: { ...b.props, badge: e.target.value },
                              }
                            : b,
                        )
                      }
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Promo Code</Label>
                    <Input
                      value={selectedBlock.props.code}
                      onChange={(e) =>
                        updateBlock(selectedBlock.id, (b) =>
                          b.type === "promo_code"
                            ? {
                                ...b,
                                props: { ...b.props, code: e.target.value },
                              }
                            : b,
                        )
                      }
                      className="h-8 text-xs font-mono"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Description</Label>
                    <Input
                      value={selectedBlock.props.description}
                      onChange={(e) =>
                        updateBlock(selectedBlock.id, (b) =>
                          b.type === "promo_code"
                            ? {
                                ...b,
                                props: {
                                  ...b.props,
                                  description: e.target.value,
                                },
                              }
                            : b,
                        )
                      }
                      className="h-8 text-xs"
                    />
                  </div>
                </>
              )}

              {selectedBlock.type === "divider" && (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <Label className="text-[11px]">Line Color</Label>
                    <Input
                      type="color"
                      value={selectedBlock.props.color}
                      onChange={(e) =>
                        updateBlock(selectedBlock.id, (b) =>
                          b.type === "divider"
                            ? { ...b, props: { ...b.props, color: e.target.value } }
                            : b,
                        )
                      }
                      className="h-8 p-1 cursor-pointer"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <Label className="text-[11px]">Vertical Spacing</Label>
                      <span className="text-muted-foreground">
                        {selectedBlock.props.marginY}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={4}
                      max={40}
                      value={selectedBlock.props.marginY}
                      onChange={(e) =>
                        updateBlock(selectedBlock.id, (b) =>
                          b.type === "divider"
                            ? {
                                ...b,
                                props: {
                                  ...b.props,
                                  marginY: Number(e.target.value),
                                },
                              }
                            : b,
                        )
                      }
                      className="w-full"
                    />
                  </div>
                </div>
              )}

              {selectedBlock.type === "spacer" && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <Label className="text-[11px]">Height</Label>
                    <span className="text-muted-foreground">
                      {selectedBlock.props.height}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={8}
                    max={96}
                    value={selectedBlock.props.height}
                    onChange={(e) =>
                      updateBlock(selectedBlock.id, (b) =>
                        b.type === "spacer"
                          ? {
                              ...b,
                              props: {
                                ...b.props,
                                height: Number(e.target.value),
                              },
                            }
                          : b,
                      )
                    }
                    className="w-full"
                  />
                </div>
              )}
            </div>
          )}
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
