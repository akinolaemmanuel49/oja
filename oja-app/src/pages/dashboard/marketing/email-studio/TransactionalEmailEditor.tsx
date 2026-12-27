import { useEffect, useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Loader2,
  Monitor,
  Save,
  Smartphone,
} from "lucide-react";
import {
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
  previewTransactionalEmail,
  upsertEmailTemplate,
  type EmailTemplate,
} from "@/api/channels/channels";
import { hydrateTemplateConfig } from "./types";

type TransactionalKind = "order_confirmation" | "order_status";
type AlignOption = "left" | "center" | "right";
type SectionKey = "heading" | "intro" | "summary" | "note" | "cta" | "outro";

interface TransactionalConfig {
  subject: string;
  heading: string;
  introText: string;
  outroText: string;
  ctaLabel: string;
  ctaUrl: string;
  accentColor: string;
  showOrderSummary: boolean;
  showNote: boolean;
  showCtaButton: boolean;
  headingAlign: AlignOption;
  introAlign: AlignOption;
  summaryAlign: AlignOption;
  ctaAlign: AlignOption;
  outroAlign: AlignOption;
  sectionOrder: SectionKey[];
}

const DEFAULT_ORDER: SectionKey[] = [
  "heading",
  "intro",
  "summary",
  "note",
  "cta",
  "outro",
];

const SECTION_LABELS: Record<SectionKey, string> = {
  heading: "Heading & Status Pill",
  intro: "Intro Message",
  summary: "Order Summary Table",
  note: "Store Note Callout",
  cta: "Action Button (CTA)",
  outro: "Closing / Outro Text",
};

const DEFAULTS: Record<TransactionalKind, TransactionalConfig> = {
  order_confirmation: {
    subject: "Order {{order_number}} confirmed — {{store_name}}",
    heading: "Thank you for your order",
    introText:
      "We've received your payment and your order {{order_number}} at {{store_name}} is now confirmed.",
    outroText: "We'll send another update as soon as your items ship.",
    ctaLabel: "View your order",
    ctaUrl: "",
    accentColor: "#111827",
    showOrderSummary: true,
    showNote: true,
    showCtaButton: false,
    headingAlign: "left",
    introAlign: "left",
    summaryAlign: "left",
    ctaAlign: "left",
    outroAlign: "left",
    sectionOrder: [...DEFAULT_ORDER],
  },
  order_status: {
    subject: "Order {{order_number}} is now {{status_label}} — {{store_name}}",
    heading: "Order status update: {{status_label}}",
    introText:
      "Your order {{order_number}} at {{store_name}} has been updated to {{status_label}}.",
    outroText:
      "Reply to this email or reach out via the store Help widget if you have any questions.",
    ctaLabel: "Track order",
    ctaUrl: "",
    accentColor: "#111827",
    showOrderSummary: true,
    showNote: true,
    showCtaButton: false,
    headingAlign: "left",
    introAlign: "left",
    summaryAlign: "left",
    ctaAlign: "left",
    outroAlign: "left",
    sectionOrder: [...DEFAULT_ORDER],
  },
};

function hydrateAllTransactional(
  raw?: EmailTemplate | null,
): Record<TransactionalKind, TransactionalConfig> {
  const tJson = (raw?.transactional_json ?? {}) as Partial<
    Record<TransactionalKind, Partial<TransactionalConfig>>
  >;
  return {
    order_confirmation: {
      ...DEFAULTS.order_confirmation,
      ...(tJson.order_confirmation ?? {}),
      sectionOrder: Array.isArray(tJson.order_confirmation?.sectionOrder)
        ? (tJson.order_confirmation.sectionOrder as SectionKey[])
        : [...DEFAULT_ORDER],
    },
    order_status: {
      ...DEFAULTS.order_status,
      ...(tJson.order_status ?? {}),
      sectionOrder: Array.isArray(tJson.order_status?.sectionOrder)
        ? (tJson.order_status.sectionOrder as SectionKey[])
        : [...DEFAULT_ORDER],
    },
  };
}

function AlignPicker({
  value,
  onChange,
}: {
  value: AlignOption;
  onChange: (v: AlignOption) => void;
}) {
  return (
    <div className="inline-flex rounded-md border bg-muted/40 p-0.5">
      {(
        [
          ["left", AlignLeft],
          ["center", AlignCenter],
          ["right", AlignRight],
        ] as const
      ).map(([opt, Icon]) => (
        <button
          key={opt}
          type="button"
          onClick={() => onChange(opt)}
          title={`Align ${opt}`}
          className={`rounded px-2 py-1 transition-colors ${
            value === opt
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Icon className="h-3.5 w-3.5" />
        </button>
      ))}
    </div>
  );
}

interface TransactionalEmailEditorProps {
  storefronts: { id: string; name: string }[];
  selectedStorefrontId: string;
  onSelectStorefrontId: (id: string) => void;
  emailTemplate: EmailTemplate | null | undefined;
  onSaved: () => void;
}

export function TransactionalEmailEditor({
  storefronts,
  selectedStorefrontId,
  onSelectStorefrontId,
  emailTemplate,
  onSaved,
}: TransactionalEmailEditorProps) {
  const [kind, setKind] = useState<TransactionalKind>("order_confirmation");
  const [configs, setConfigs] = useState<
    Record<TransactionalKind, TransactionalConfig>
  >(() => hydrateAllTransactional(emailTemplate));
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<{ subject: string; html: string }>({
    subject: "",
    html: "",
  });

  const activeCfg = configs[kind];
  const storeName =
    storefronts.find((sf) => sf.id === selectedStorefrontId)?.name ??
    storefronts[0]?.name ??
    "Your Store";
  const baseTpl = hydrateTemplateConfig(emailTemplate, storeName);

  const updateActive = (patch: Partial<TransactionalConfig>) => {
    setConfigs((prev) => ({
      ...prev,
      [kind]: { ...prev[kind], ...patch },
    }));
  };

  const moveSection = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= activeCfg.sectionOrder.length) return;
    const copy = [...activeCfg.sectionOrder];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    updateActive({ sectionOrder: copy });
  };

  useEffect(() => {
    let active = true;
    const t = setTimeout(() => {
      void previewTransactionalEmail({
        kind,
        store_name: storeName,
        header_json: baseTpl.header as unknown as Record<string, unknown>,
        footer_json: baseTpl.footer as unknown as Record<string, unknown>,
        theme_json: baseTpl.theme as unknown as Record<string, unknown>,
        transactional_json: configs as unknown as Record<string, unknown>,
      })
        .then((res) => {
          if (active) setPreview(res);
        })
        .catch(() => undefined);
    }, 180);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [kind, storeName, configs, baseTpl.header, baseTpl.footer, baseTpl.theme]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await upsertEmailTemplate({
        storefront_id:
          selectedStorefrontId && selectedStorefrontId !== "all"
            ? selectedStorefrontId
            : null,
        name: baseTpl.name,
        header_json: baseTpl.header as unknown as Record<string, unknown>,
        footer_json: baseTpl.footer as unknown as Record<string, unknown>,
        theme_json: baseTpl.theme as unknown as Record<string, unknown>,
        transactional_json: configs as unknown as Record<string, unknown>,
      });
      toast.success("Transactional email settings saved");
      onSaved();
    } catch (err) {
      toast.error("Could not save transactional emails", {
        description: err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left Editor Controls */}
      <Card className="lg:col-span-5">
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">
                Order &amp; Status Emails
              </CardTitle>
              <CardDescription>
                Inherits your Email Studio header &amp; footer. Customize copy,
                alignment, and section positioning.
              </CardDescription>
            </div>
            <Button
              size="sm"
              onClick={() => void handleSave()}
              disabled={saving}
            >
              {saving ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="mr-1.5 h-3.5 w-3.5" />
              )}
              Save
            </Button>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <select
              value={selectedStorefrontId}
              onChange={(e) => onSelectStorefrontId(e.target.value)}
              className="h-9 rounded-md border bg-background px-2.5 text-xs"
            >
              <option value="all">All storefronts (Default)</option>
              {storefronts.map((sf) => (
                <option key={sf.id} value={sf.id}>
                  {sf.name}
                </option>
              ))}
            </select>

            <div className="flex rounded-md border bg-muted/40 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setKind("order_confirmation")}
                className={`flex-1 rounded px-2 py-1 font-medium ${
                  kind === "order_confirmation"
                    ? "bg-background shadow-sm"
                    : "text-muted-foreground"
                }`}
              >
                Confirmation
              </button>
              <button
                type="button"
                onClick={() => setKind("order_status")}
                className={`flex-1 rounded px-2 py-1 font-medium ${
                  kind === "order_status"
                    ? "bg-background shadow-sm"
                    : "text-muted-foreground"
                }`}
              >
                Status Update
              </button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 text-xs">
          <div className="space-y-1.5">
            <Label className="text-xs">
              Subject (tokens: <code>{"{{order_number}}"}</code>,{" "}
              <code>{"{{store_name}}"}</code>,{" "}
              <code>{"{{status_label}}"}</code>)
            </Label>
            <Input
              value={activeCfg.subject}
              onChange={(e) => updateActive({ subject: e.target.value })}
              className="h-8 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs">Heading</Label>
              <AlignPicker
                value={activeCfg.headingAlign}
                onChange={(v) => updateActive({ headingAlign: v })}
              />
            </div>
            <Input
              value={activeCfg.heading}
              onChange={(e) => updateActive({ heading: e.target.value })}
              className="h-8 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs">Intro Message</Label>
              <AlignPicker
                value={activeCfg.introAlign}
                onChange={(v) => updateActive({ introAlign: v })}
              />
            </div>
            <Textarea
              rows={3}
              value={activeCfg.introText}
              onChange={(e) => updateActive({ introText: e.target.value })}
              className="text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs">Closing / Outro Text</Label>
              <AlignPicker
                value={activeCfg.outroAlign}
                onChange={(v) => updateActive({ outroAlign: v })}
              />
            </div>
            <Textarea
              rows={2}
              value={activeCfg.outroText}
              onChange={(e) => updateActive({ outroText: e.target.value })}
              className="text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="space-y-1">
              <Label className="text-xs">Accent Color</Label>
              <Input
                type="color"
                value={activeCfg.accentColor}
                onChange={(e) => updateActive({ accentColor: e.target.value })}
                className="h-8 p-1 cursor-pointer"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Summary Alignment</Label>
              <div>
                <AlignPicker
                  value={activeCfg.summaryAlign}
                  onChange={(v) => updateActive({ summaryAlign: v })}
                />
              </div>
            </div>
          </div>

          <div className="space-y-2 rounded-lg border p-3">
            <div className="flex items-center justify-between">
              <span className="font-medium">Show itemized order summary</span>
              <Switch
                checked={activeCfg.showOrderSummary}
                onCheckedChange={(v) => updateActive({ showOrderSummary: v })}
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="font-medium">Show store note callout</span>
              <Switch
                checked={activeCfg.showNote}
                onCheckedChange={(v) => updateActive({ showNote: v })}
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="font-medium">Show CTA button</span>
              <Switch
                checked={activeCfg.showCtaButton}
                onCheckedChange={(v) => updateActive({ showCtaButton: v })}
              />
            </div>
          </div>

          {activeCfg.showCtaButton && (
            <div className="space-y-2 rounded-lg border p-3 bg-muted/20">
              <div className="flex items-center justify-between">
                <Label className="text-xs">CTA Button Alignment</Label>
                <AlignPicker
                  value={activeCfg.ctaAlign}
                  onChange={(v) => updateActive({ ctaAlign: v })}
                />
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <Input
                  value={activeCfg.ctaLabel}
                  onChange={(e) => updateActive({ ctaLabel: e.target.value })}
                  placeholder="Button label"
                  className="h-8 text-xs"
                />
                <Input
                  value={activeCfg.ctaUrl}
                  onChange={(e) => updateActive({ ctaUrl: e.target.value })}
                  placeholder="https://..."
                  className="h-8 text-xs"
                />
              </div>
            </div>
          )}

          {/* Section Positioning */}
          <div className="space-y-2 pt-1">
            <Label className="text-xs font-semibold">
              Section Positioning (Top to Bottom)
            </Label>
            <div className="space-y-1.5">
              {activeCfg.sectionOrder.map((key, idx) => (
                <div
                  key={key}
                  className="flex items-center justify-between rounded-md border bg-background px-2.5 py-1.5"
                >
                  <span className="font-medium">{SECTION_LABELS[key]}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveSection(idx, -1)}
                      className="rounded p-1 text-muted-foreground hover:bg-muted disabled:opacity-30"
                      title="Move up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === activeCfg.sectionOrder.length - 1}
                      onClick={() => moveSection(idx, 1)}
                      className="rounded p-1 text-muted-foreground hover:bg-muted disabled:opacity-30"
                      title="Move down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Right Live Preview */}
      <Card className="lg:col-span-7 overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between border-b py-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold truncate">
              Subject: {preview.subject || "Loading preview..."}
            </div>
            <div className="text-[11px] text-muted-foreground">
              Live server-rendered transactional email preview
            </div>
          </div>
          <div className="flex items-center rounded-md border bg-muted/40 p-0.5">
            <button
              type="button"
              onClick={() => setViewport("desktop")}
              className={`rounded p-1.5 ${
                viewport === "desktop" ? "bg-background shadow-sm" : "text-muted-foreground"
              }`}
              title="Desktop preview"
            >
              <Monitor className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewport("mobile")}
              className={`rounded p-1.5 ${
                viewport === "mobile" ? "bg-background shadow-sm" : "text-muted-foreground"
              }`}
              title="Mobile preview"
            >
              <Smartphone className="h-3.5 w-3.5" />
            </button>
          </div>
        </CardHeader>
        <CardContent className="bg-zinc-100 p-4 flex justify-center">
          <iframe
            srcDoc={preview.html}
            sandbox=""
            title="Transactional email preview"
            className="h-[620px] rounded-lg border bg-white transition-all"
            style={{ width: viewport === "desktop" ? "100%" : "390px" }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
