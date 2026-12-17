import type { ChannelType, EmailTemplate } from "@/api/channels/channels";

export type SocialChannelType = Exclude<ChannelType, "email">;
export type SocialAspect = "square" | "landscape" | "portrait";

export interface PlatformPostDraft {
  text: string;
  mediaUrl: string;
  hashtags: string;
  ctaUrl: string;
  aspect: SocialAspect;
  recipientPhones?: string;
}

export type PlatformPayloadsMap = Partial<
  Record<SocialChannelType, PlatformPostDraft>
>;

export type EmailAlign = "left" | "center" | "right";

export interface EmailTheme {
  backgroundColor: string;
  surfaceColor: string;
  textColor: string;
  mutedColor: string;
  accentColor: string;
  fontFamily: string;
  borderRadius: number;
  contentWidth: number;
}

export interface EmailHeaderConfig {
  enabled: boolean;
  logoUrl: string;
  logoHeight: number;
  brandName: string;
  tagline: string;
  backgroundColor: string;
  textColor: string;
  align: EmailAlign;
  paddingY: number;
  showDivider: boolean;
}

export interface EmailSocialLink {
  id: string;
  label: string;
  url: string;
}

export interface EmailFooterConfig {
  enabled: boolean;
  companyName: string;
  address: string;
  unsubscribeText: string;
  backgroundColor: string;
  textColor: string;
  align: EmailAlign;
  paddingY: number;
  socialLinks: EmailSocialLink[];
}

export interface EmailTemplateConfig {
  name: string;
  theme: EmailTheme;
  header: EmailHeaderConfig;
  footer: EmailFooterConfig;
}

export type EmailBlockType =
  | "heading"
  | "text"
  | "image"
  | "button"
  | "promo_code"
  | "divider"
  | "spacer";

export interface HeadingBlock {
  id: string;
  type: "heading";
  props: {
    text: string;
    level: "h1" | "h2" | "h3";
    align: EmailAlign;
    color: string;
  };
}

export interface TextBlock {
  id: string;
  type: "text";
  props: {
    text: string;
    fontSize: number;
    align: EmailAlign;
    color: string;
  };
}

export interface ImageBlock {
  id: string;
  type: "image";
  props: {
    src: string;
    alt: string;
    caption: string;
    linkUrl: string;
    widthPercent: number;
    borderRadius: number;
    align: EmailAlign;
  };
}

export interface ButtonBlock {
  id: string;
  type: "button";
  props: {
    label: string;
    url: string;
    backgroundColor: string;
    textColor: string;
    align: EmailAlign;
    borderRadius: number;
    fullWidth: boolean;
  };
}

export interface PromoCodeBlock {
  id: string;
  type: "promo_code";
  props: {
    badge: string;
    code: string;
    description: string;
    backgroundColor: string;
    borderColor: string;
    textColor: string;
  };
}

export interface DividerBlock {
  id: string;
  type: "divider";
  props: {
    color: string;
    thickness: number;
    marginY: number;
  };
}

export interface SpacerBlock {
  id: string;
  type: "spacer";
  props: {
    height: number;
  };
}

export type EmailBlock =
  | HeadingBlock
  | TextBlock
  | ImageBlock
  | ButtonBlock
  | PromoCodeBlock
  | DividerBlock
  | SpacerBlock;

export interface EmailThemePreset {
  id: string;
  name: string;
  theme: EmailTheme;
  headerBg: string;
  headerText: string;
  footerBg: string;
  footerText: string;
}

export const EMAIL_THEME_PRESETS: EmailThemePreset[] = [
  {
    id: "clean-studio",
    name: "Clean Studio",
    theme: {
      backgroundColor: "#f3f4f6",
      surfaceColor: "#ffffff",
      textColor: "#111827",
      mutedColor: "#6b7280",
      accentColor: "#111827",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      borderRadius: 12,
      contentWidth: 600,
    },
    headerBg: "#ffffff",
    headerText: "#111827",
    footerBg: "#f9fafb",
    footerText: "#6b7280",
  },
  {
    id: "warm-editorial",
    name: "Warm Editorial",
    theme: {
      backgroundColor: "#f5f0ea",
      surfaceColor: "#fffdf9",
      textColor: "#1f1a17",
      mutedColor: "#6e6259",
      accentColor: "#b45309",
      fontFamily: "Georgia, Cambria, 'Times New Roman', serif",
      borderRadius: 8,
      contentWidth: 600,
    },
    headerBg: "#1f1a17",
    headerText: "#fffdf9",
    footerBg: "#f5f0ea",
    footerText: "#6e6259",
  },
  {
    id: "midnight-luxe",
    name: "Midnight Luxe",
    theme: {
      backgroundColor: "#0f172a",
      surfaceColor: "#1e293b",
      textColor: "#f8fafc",
      mutedColor: "#94a3b8",
      accentColor: "#6366f1",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      borderRadius: 14,
      contentWidth: 600,
    },
    headerBg: "#0f172a",
    headerText: "#f8fafc",
    footerBg: "#0f172a",
    footerText: "#94a3b8",
  },
  {
    id: "fresh-mint",
    name: "Fresh Mint",
    theme: {
      backgroundColor: "#ecfdf5",
      surfaceColor: "#ffffff",
      textColor: "#064e3b",
      mutedColor: "#047857",
      accentColor: "#059669",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      borderRadius: 16,
      contentWidth: 600,
    },
    headerBg: "#064e3b",
    headerText: "#ffffff",
    footerBg: "#f0fdf4",
    footerText: "#047857",
  },
];

export const DEFAULT_EMAIL_TEMPLATE: EmailTemplateConfig = {
  name: "Default Email Template",
  theme: EMAIL_THEME_PRESETS[0].theme,
  header: {
    enabled: true,
    logoUrl: "",
    logoHeight: 40,
    brandName: "Your Store",
    tagline: "Curated goods delivered to your door",
    backgroundColor: "#ffffff",
    textColor: "#111827",
    align: "center",
    paddingY: 24,
    showDivider: true,
  },
  footer: {
    enabled: true,
    companyName: "Your Store",
    address: "Lagos • Worldwide Shipping",
    unsubscribeText: "You received this email because you subscribed to store updates.",
    backgroundColor: "#f9fafb",
    textColor: "#6b7280",
    align: "center",
    paddingY: 24,
    socialLinks: [
      { id: "ig", label: "Instagram", url: "https://instagram.com" },
      { id: "wa", label: "WhatsApp", url: "https://wa.me" },
    ],
  },
};

export function uid(prefix = "blk"): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createBlock(type: EmailBlockType): EmailBlock {
  switch (type) {
    case "heading":
      return {
        id: uid("hd"),
        type: "heading",
        props: {
          text: "New Season Arrivals Are Here",
          level: "h1",
          align: "left",
          color: "#111827",
        },
      };
    case "text":
      return {
        id: uid("txt"),
        type: "text",
        props: {
          text: "Write your campaign story, product highlights, or announcement here. Double-click any text on the canvas to edit inline.",
          fontSize: 15,
          align: "left",
          color: "#374151",
        },
      };
    case "image":
      return {
        id: uid("img"),
        type: "image",
        props: {
          src: "",
          alt: "Campaign banner",
          caption: "",
          linkUrl: "",
          widthPercent: 100,
          borderRadius: 10,
          align: "center",
        },
      };
    case "button":
      return {
        id: uid("btn"),
        type: "button",
        props: {
          label: "Shop the Collection",
          url: "https://",
          backgroundColor: "#111827",
          textColor: "#ffffff",
          align: "center",
          borderRadius: 8,
          fullWidth: false,
        },
      };
    case "promo_code":
      return {
        id: uid("promo"),
        type: "promo_code",
        props: {
          badge: "LIMITED OFFER",
          code: "WELCOME15",
          description: "Use this code at checkout for 15% off your order.",
          backgroundColor: "#f9fafb",
          borderColor: "#d1d5db",
          textColor: "#111827",
        },
      };
    case "divider":
      return {
        id: uid("div"),
        type: "divider",
        props: {
          color: "#e5e7eb",
          thickness: 1,
          marginY: 16,
        },
      };
    case "spacer":
      return {
        id: uid("spc"),
        type: "spacer",
        props: {
          height: 24,
        },
      };
  }
}

export function createDefaultCampaignBlocks(): EmailBlock[] {
  return [
    {
      id: uid("hd"),
      type: "heading",
      props: {
        text: "Weekend Drop: Fresh Arrivals & Exclusive Offer",
        level: "h1",
        align: "left",
        color: "#111827",
      },
    },
    {
      id: uid("txt"),
      type: "text",
      props: {
        text: "We just restocked our customer favorites and added new pieces to the storefront. Enjoy early access before they sell out.",
        fontSize: 15,
        align: "left",
        color: "#374151",
      },
    },
    {
      id: uid("promo"),
      type: "promo_code",
      props: {
        badge: "VIP ACCESS",
        code: "WEEKEND20",
        description: "Apply at checkout for 20% off all orders this weekend.",
        backgroundColor: "#f9fafb",
        borderColor: "#d1d5db",
        textColor: "#111827",
      },
    },
    {
      id: uid("btn"),
      type: "button",
      props: {
        label: "Shop Now",
        url: "https://",
        backgroundColor: "#111827",
        textColor: "#ffffff",
        align: "left",
        borderRadius: 8,
        fullWidth: false,
      },
    },
  ];
}

export function hydrateTemplateConfig(
  raw?: EmailTemplate | null,
  fallbackBrand?: string,
): EmailTemplateConfig {
  const baseHeader: EmailHeaderConfig = {
    ...DEFAULT_EMAIL_TEMPLATE.header,
    brandName: fallbackBrand || DEFAULT_EMAIL_TEMPLATE.header.brandName,
  };
  const baseFooter: EmailFooterConfig = {
    ...DEFAULT_EMAIL_TEMPLATE.footer,
    companyName: fallbackBrand || DEFAULT_EMAIL_TEMPLATE.footer.companyName,
  };

  if (!raw) {
    return {
      name: DEFAULT_EMAIL_TEMPLATE.name,
      theme: { ...DEFAULT_EMAIL_TEMPLATE.theme },
      header: baseHeader,
      footer: baseFooter,
    };
  }

  const theme = {
    ...DEFAULT_EMAIL_TEMPLATE.theme,
    ...(raw.theme_json as Partial<EmailTheme>),
  };
  const header = {
    ...baseHeader,
    ...(raw.header_json as Partial<EmailHeaderConfig>),
  };
  const rawFooter = raw.footer_json as Partial<EmailFooterConfig>;
  const footer: EmailFooterConfig = {
    ...baseFooter,
    ...rawFooter,
    socialLinks: Array.isArray(rawFooter?.socialLinks)
      ? rawFooter.socialLinks
      : baseFooter.socialLinks,
  };

  return {
    name: raw.name || DEFAULT_EMAIL_TEMPLATE.name,
    theme,
    header,
    footer,
  };
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function safeHref(url: string): string {
  const trimmed = (url || "").trim();
  if (!trimmed) return "";
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("mailto:")
  ) {
    return escapeHtml(trimmed);
  }
  return "";
}

export function renderEmailToHtml(
  template: EmailTemplateConfig,
  blocks: EmailBlock[],
  previewTitle = "Campaign",
): string {
  const { theme, header, footer } = template;
  const maxWidth = theme.contentWidth || 600;

  const headerHtml = header.enabled
    ? `<tr>
        <td style="background:${escapeHtml(header.backgroundColor)};color:${escapeHtml(header.textColor)};padding:${header.paddingY}px 28px;text-align:${header.align};${header.showDivider ? "border-bottom:1px solid #e5e7eb;" : ""}">
          ${
            header.logoUrl && safeHref(header.logoUrl)
              ? `<div style="margin-bottom:${header.brandName || header.tagline ? 10 : 0}px;">
                   <img src="${safeHref(header.logoUrl)}" alt="${escapeHtml(header.brandName || "Logo")}" style="height:${header.logoHeight}px;max-width:100%;object-fit:contain;display:inline-block;" />
                 </div>`
              : ""
          }
          ${
            header.brandName
              ? `<div style="font-size:20px;font-weight:700;letter-spacing:-0.02em;line-height:1.25;">${escapeHtml(header.brandName)}</div>`
              : ""
          }
          ${
            header.tagline
              ? `<div style="font-size:13px;opacity:0.78;margin-top:4px;">${escapeHtml(header.tagline)}</div>`
              : ""
          }
        </td>
      </tr>`
    : "";

  const bodyBlocksHtml = blocks
    .map((block) => {
      switch (block.type) {
        case "heading": {
          const size =
            block.props.level === "h1"
              ? 24
              : block.props.level === "h2"
                ? 20
                : 17;
          return `<div style="margin:0 0 14px 0;text-align:${block.props.align};">
            <${block.props.level} style="margin:0;font-size:${size}px;line-height:1.3;font-weight:700;color:${escapeHtml(block.props.color)};">${escapeHtml(block.props.text)}</${block.props.level}>
          </div>`;
        }
        case "text": {
          const paragraphs = escapeHtml(block.props.text).replaceAll("\n", "<br/>");
          return `<div style="margin:0 0 16px 0;text-align:${block.props.align};font-size:${block.props.fontSize}px;line-height:1.65;color:${escapeHtml(block.props.color)};">${paragraphs}</div>`;
        }
        case "image": {
          const src = safeHref(block.props.src);
          if (!src) return "";
          const imgTag = `<img src="${src}" alt="${escapeHtml(block.props.alt || "")}" style="width:${block.props.widthPercent}%;max-width:100%;height:auto;border-radius:${block.props.borderRadius}px;display:inline-block;" />`;
          const href = safeHref(block.props.linkUrl);
          const wrapped = href
            ? `<a href="${href}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">${imgTag}</a>`
            : imgTag;
          const caption = block.props.caption
            ? `<div style="font-size:12px;color:${escapeHtml(theme.mutedColor)};margin-top:6px;">${escapeHtml(block.props.caption)}</div>`
            : "";
          return `<div style="margin:0 0 18px 0;text-align:${block.props.align};">${wrapped}${caption}</div>`;
        }
        case "button": {
          const href = safeHref(block.props.url) || "#";
          const display = block.props.fullWidth ? "block" : "inline-block";
          return `<div style="margin:18px 0;text-align:${block.props.align};">
            <a href="${href}" target="_blank" rel="noopener noreferrer" style="display:${display};padding:12px 24px;background:${escapeHtml(block.props.backgroundColor)};color:${escapeHtml(block.props.textColor)};text-decoration:none;font-size:14px;font-weight:600;border-radius:${block.props.borderRadius}px;text-align:center;">${escapeHtml(block.props.label)}</a>
          </div>`;
        }
        case "promo_code": {
          return `<div style="margin:18px 0;padding:18px 20px;background:${escapeHtml(block.props.backgroundColor)};border:1.5px dashed ${escapeHtml(block.props.borderColor)};border-radius:10px;text-align:center;color:${escapeHtml(block.props.textColor)};">
            ${block.props.badge ? `<div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;opacity:0.7;margin-bottom:6px;">${escapeHtml(block.props.badge)}</div>` : ""}
            <div style="font-size:22px;font-weight:800;letter-spacing:0.12em;font-family:monospace;">${escapeHtml(block.props.code)}</div>
            ${block.props.description ? `<div style="font-size:13px;opacity:0.8;margin-top:6px;">${escapeHtml(block.props.description)}</div>` : ""}
          </div>`;
        }
        case "divider": {
          return `<div style="margin:${block.props.marginY}px 0;border-top:${block.props.thickness}px solid ${escapeHtml(block.props.color)};height:0;line-height:0;"></div>`;
        }
        case "spacer": {
          return `<div style="height:${block.props.height}px;line-height:${block.props.height}px;">&nbsp;</div>`;
        }
      }
    })
    .join("\n");

  const validSocials = footer.socialLinks.filter((s) => s.label && safeHref(s.url));
  const socialsHtml =
    validSocials.length > 0
      ? `<div style="margin-bottom:10px;">${validSocials
          .map(
            (s) =>
              `<a href="${safeHref(s.url)}" target="_blank" rel="noopener noreferrer" style="color:${escapeHtml(footer.textColor)};text-decoration:underline;font-size:12px;margin:0 8px;">${escapeHtml(s.label)}</a>`,
          )
          .join("")}</div>`
      : "";

  const footerHtml = footer.enabled
    ? `<tr>
        <td style="background:${escapeHtml(footer.backgroundColor)};color:${escapeHtml(footer.textColor)};padding:${footer.paddingY}px 28px;text-align:${footer.align};border-top:1px solid #e5e7eb;">
          ${socialsHtml}
          ${footer.companyName ? `<div style="font-size:13px;font-weight:600;margin-bottom:4px;">${escapeHtml(footer.companyName)}</div>` : ""}
          ${footer.address ? `<div style="font-size:12px;opacity:0.85;margin-bottom:6px;">${escapeHtml(footer.address)}</div>` : ""}
          ${footer.unsubscribeText ? `<div style="font-size:11px;opacity:0.7;">${escapeHtml(footer.unsubscribeText)}</div>` : ""}
        </td>
      </tr>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(previewTitle)}</title>
</head>
<body style="margin:0;padding:0;background:${escapeHtml(theme.backgroundColor)};font-family:${theme.fontFamily};color:${escapeHtml(theme.textColor)};">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:${escapeHtml(theme.backgroundColor)};padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:${maxWidth}px;background:${escapeHtml(theme.surfaceColor)};border-radius:${theme.borderRadius}px;overflow:hidden;border:1px solid rgba(0,0,0,0.06);">
          ${headerHtml}
          <tr>
            <td style="padding:28px;background:${escapeHtml(theme.surfaceColor)};color:${escapeHtml(theme.textColor)};">
              ${bodyBlocksHtml}
            </td>
          </tr>
          ${footerHtml}
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function extractPlainText(blocks: EmailBlock[]): string {
  const parts: string[] = [];
  for (const b of blocks) {
    if (b.type === "heading" || b.type === "text") {
      if (b.props.text.trim()) parts.push(b.props.text.trim());
    } else if (b.type === "promo_code") {
      parts.push(`Use code ${b.props.code}: ${b.props.description}`.trim());
    } else if (b.type === "button" && b.props.label.trim()) {
      const url = b.props.url.trim();
      parts.push(
        url && url !== "https://" ? `${b.props.label}: ${url}` : b.props.label,
      );
    }
  }
  return parts.join("\n\n") || "Check out our latest update.";
}

export function extractPrimaryCta(blocks: EmailBlock[]): {
  label?: string;
  url?: string;
} {
  const btn = blocks.find((b): b is ButtonBlock => b.type === "button");
  if (!btn) return {};
  const url = btn.props.url.trim();
  return {
    label: btn.props.label.trim() || undefined,
    url: url && url !== "https://" ? url : undefined,
  };
}

export function extractCampaignHighlights(
  title: string,
  blocks: EmailBlock[],
): {
  headline: string;
  body: string;
  promoCode?: string;
  imageUrl: string;
  ctaUrl: string;
} {
  const heading = blocks.find((b): b is HeadingBlock => b.type === "heading");
  const textBlock = blocks.find((b): b is TextBlock => b.type === "text");
  const promoBlock = blocks.find(
    (b): b is PromoCodeBlock => b.type === "promo_code",
  );
  const imageBlock = blocks.find((b): b is ImageBlock => b.type === "image");
  const cta = extractPrimaryCta(blocks);

  return {
    headline: heading?.props.text.trim() || title.trim() || "New Update",
    body: textBlock?.props.text.trim() || "",
    promoCode: promoBlock?.props.code.trim() || undefined,
    imageUrl: imageBlock?.props.src.trim() || "",
    ctaUrl: cta.url || "",
  };
}

export function formatCampaignForPlatform(
  platform: SocialChannelType,
  title: string,
  blocks: EmailBlock[],
  brandName: string,
): PlatformPostDraft {
  const { headline, body, promoCode, imageUrl, ctaUrl } =
    extractCampaignHighlights(title, blocks);
  const slugTag = brandName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 20);
  const defaultTags = [slugTag ? `#${slugTag}` : "", "#newarrivals", "#shopnow"]
    .filter(Boolean)
    .join(" ");

  switch (platform) {
    case "whatsapp": {
      const lines = [`*${headline}*`];
      if (body) lines.push(body);
      if (promoCode) lines.push(`Use code *${promoCode}* at checkout`);
      return {
        text: lines.join("\n\n"),
        mediaUrl: imageUrl,
        hashtags: "",
        ctaUrl,
        aspect: "square",
        recipientPhones: "",
      };
    }
    case "instagram": {
      const lines = [headline];
      if (body) lines.push(body);
      if (promoCode) lines.push(`Promo code: ${promoCode}`);
      return {
        text: lines.join("\n\n"),
        mediaUrl: imageUrl,
        hashtags: defaultTags,
        ctaUrl,
        aspect: "square",
      };
    }
    case "facebook": {
      const lines = [headline];
      if (body) lines.push(body);
      if (promoCode) lines.push(`Code: ${promoCode}`);
      return {
        text: lines.join("\n\n"),
        mediaUrl: imageUrl,
        hashtags: slugTag ? `#${slugTag}` : "",
        ctaUrl,
        aspect: "landscape",
      };
    }
    case "telegram": {
      const lines = [headline];
      if (body) lines.push(body);
      if (promoCode) lines.push(`Promo: ${promoCode}`);
      return {
        text: lines.join("\n\n"),
        mediaUrl: imageUrl,
        hashtags: "",
        ctaUrl,
        aspect: "landscape",
      };
    }
    case "x": {
      const promoSnippet = promoCode ? ` Code: ${promoCode}.` : "";
      const maxLen = ctaUrl ? 245 : 275;
      const raw = `${headline}${promoSnippet}${body ? ` — ${body}` : ""}`;
      const trimmed =
        raw.length > maxLen ? `${raw.slice(0, maxLen - 1).trimEnd()}…` : raw;
      return {
        text: trimmed,
        mediaUrl: imageUrl,
        hashtags: slugTag ? `#${slugTag}` : "",
        ctaUrl,
        aspect: "landscape",
      };
    }
  }
}

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

export function downloadSocialCardPng(opts: {
  brandName: string;
  headline: string;
  body: string;
  promoCode?: string;
  accentColor: string;
  bgColor: string;
  textColor: string;
  aspect: SocialAspect;
  filename: string;
}): void {
  const dims =
    opts.aspect === "square"
      ? { w: 1080, h: 1080 }
      : opts.aspect === "portrait"
        ? { w: 1080, h: 1350 }
        : { w: 1200, h: 675 };

  const canvas = document.createElement("canvas");
  canvas.width = dims.w;
  canvas.height = dims.h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Background
  ctx.fillStyle = opts.bgColor || "#ffffff";
  ctx.fillRect(0, 0, dims.w, dims.h);

  // Top accent bar
  ctx.fillStyle = opts.accentColor || "#111827";
  ctx.fillRect(0, 0, dims.w, 16);

  const padX = 88;
  const contentW = dims.w - padX * 2;
  let y = 110;

  // Brand pill
  ctx.font = "700 28px Inter, system-ui, sans-serif";
  ctx.fillStyle = opts.accentColor || "#111827";
  ctx.fillText((opts.brandName || "Storefront").toUpperCase(), padX, y);
  y += 72;

  // Headline
  ctx.fillStyle = opts.textColor || "#111827";
  ctx.font = "800 58px Inter, system-ui, sans-serif";
  const headLines = wrapCanvasLines(ctx, opts.headline, contentW, 3);
  for (const line of headLines) {
    ctx.fillText(line, padX, y);
    y += 72;
  }

  y += 18;
  // Body
  if (opts.body) {
    ctx.font = "400 32px Inter, system-ui, sans-serif";
    ctx.globalAlpha = 0.8;
    const bodyLines = wrapCanvasLines(ctx, opts.body, contentW, 4);
    for (const line of bodyLines) {
      ctx.fillText(line, padX, y);
      y += 46;
    }
    ctx.globalAlpha = 1;
  }

  // Promo badge
  if (opts.promoCode) {
    const boxY = Math.min(y + 36, dims.h - 170);
    ctx.strokeStyle = opts.accentColor || "#111827";
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 8]);
    ctx.strokeRect(padX, boxY, 440, 96);
    ctx.setLineDash([]);
    ctx.fillStyle = opts.accentColor || "#111827";
    ctx.font = "800 40px monospace";
    ctx.fillText(opts.promoCode, padX + 28, boxY + 62);
  }

  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${opts.filename || "campaign-card"}.png`;
    link.click();
    URL.revokeObjectURL(url);
  }, "image/png");
}
