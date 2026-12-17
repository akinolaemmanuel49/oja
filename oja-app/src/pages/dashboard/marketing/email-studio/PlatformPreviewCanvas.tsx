import { Download, RefreshCw } from "lucide-react";
import { Button } from "@oja/ui";
import type {
  EmailTheme,
  PlatformPostDraft,
  SocialChannelType,
} from "./types";

interface PlatformPreviewCanvasProps {
  platform: SocialChannelType;
  draft: PlatformPostDraft;
  brandName: string;
  logoUrl: string;
  promoCode?: string;
  theme: EmailTheme;
  onSyncFromEmail: () => void;
  onDownloadCard: () => void;
}

const PLATFORM_LABELS: Record<SocialChannelType, string> = {
  whatsapp: "WhatsApp Broadcast / Share",
  instagram: "Instagram Post",
  facebook: "Facebook Page Post",
  telegram: "Telegram Channel Post",
  x: "X (Twitter) Post",
};

export function PlatformPreviewCanvas({
  platform,
  draft,
  brandName,
  logoUrl,
  promoCode,
  theme,
  onSyncFromEmail,
  onDownloadCard,
}: PlatformPreviewCanvasProps) {
  const combinedXLength = [draft.text, draft.hashtags, draft.ctaUrl]
    .filter(Boolean)
    .join(" ").length;
  const xOverLimit = platform === "x" && combinedXLength > 280;

  const aspectClass =
    draft.aspect === "square"
      ? "aspect-square"
      : draft.aspect === "portrait"
        ? "aspect-[4/5]"
        : "aspect-video";

  return (
    <div className="w-full max-w-lg mx-auto space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2 shadow-sm">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold">
            {PLATFORM_LABELS[platform]}
          </span>
          {platform === "x" && (
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                xOverLimit
                  ? "bg-red-100 text-red-700"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {combinedXLength}/280
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={onSyncFromEmail}
            className="gap-1"
          >
            <RefreshCw className="h-3 w-3" />
            Sync from Email
          </Button>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={onDownloadCard}
            className="gap-1"
          >
            <Download className="h-3 w-3" />
            Download PNG
          </Button>
        </div>
      </div>

      {/* Platform Card */}
      <div
        className={`rounded-2xl border shadow-md overflow-hidden ${
          platform === "whatsapp"
            ? "bg-[#efeae2] border-[#d9d2c7]"
            : "bg-white border-zinc-200"
        }`}
      >
        {/* Header */}
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-black/5 bg-white/90">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={brandName}
              className="h-8 w-8 rounded-full object-cover border"
            />
          ) : (
            <div
              className="h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold text-white"
              style={{ backgroundColor: theme.accentColor }}
            >
              {(brandName || "S").slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="text-xs font-semibold text-zinc-900 truncate">
              {brandName || "Your Store"}
            </div>
            <div className="text-[11px] text-zinc-500 capitalize">
              {platform} preview
            </div>
          </div>
        </div>

        {/* Media Visual */}
        <div className={`w-full overflow-hidden bg-zinc-100 ${aspectClass}`}>
          {draft.mediaUrl ? (
            <img
              src={draft.mediaUrl}
              alt="Social media visual"
              className="h-full w-full object-cover"
            />
          ) : (
            <div
              className="h-full w-full p-8 flex flex-col justify-between"
              style={{
                backgroundColor: theme.surfaceColor,
                color: theme.textColor,
                borderTop: `6px solid ${theme.accentColor}`,
              }}
            >
              <div
                className="text-[11px] font-bold uppercase tracking-widest"
                style={{ color: theme.accentColor }}
              >
                {brandName || "Your Store"}
              </div>
              <div className="space-y-2">
                <div className="text-xl font-extrabold leading-tight line-clamp-3">
                  {draft.text.split("\n")[0] || "Campaign Headline"}
                </div>
                {promoCode && (
                  <div
                    className="inline-block rounded-md border-2 border-dashed px-3 py-1 font-mono text-sm font-bold"
                    style={{
                      borderColor: theme.accentColor,
                      color: theme.accentColor,
                    }}
                  >
                    {promoCode}
                  </div>
                )}
              </div>
              <div className="text-[11px] opacity-60">
                Auto-generated card — upload a custom image or click Download PNG
              </div>
            </div>
          )}
        </div>

        {/* Copy & Hashtags */}
        <div
          className={`p-4 space-y-2 text-sm text-zinc-800 ${
            platform === "whatsapp"
              ? "m-3 rounded-xl bg-[#d9fdd3] shadow-sm"
              : ""
          }`}
        >
          <p className="whitespace-pre-wrap leading-relaxed">
            {draft.text || "Write your platform-specific post copy in the right inspector."}
          </p>
          {draft.hashtags && (
            <p className="text-xs font-medium text-blue-600">{draft.hashtags}</p>
          )}
          {draft.ctaUrl && (
            <p className="text-xs text-blue-700 underline break-all">
              {draft.ctaUrl}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
