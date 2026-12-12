import type {
  CanvasNode,
  NodeType,
  StorefrontDesign,
  StorefrontPage,
  ThemeTokens,
} from "./types";
import { cloneNodeWithFreshIds, uid } from "./tree";

export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  theme: ThemeTokens;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: "tech-studio",
    name: "Minimalist Tech Studio",
    description: "Monochrome surfaces, precision orange accent, bold display type",
    theme: {
      colors: {
        primary: "#0A0A0A",
        secondary: "#18181B",
        accent: "#FF4D00",
        background: "#FFFFFF",
        surface: "#F5F5F7",
        text: "#0A0A0A",
        textMuted: "#6E6E73",
        border: "#E5E5EA",
      },
      fonts: {
        heading: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
        body: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
        mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
      },
      radius: "12px",
    },
  },
  {
    id: "editorial-dtc",
    name: "Modern Editorial DTC",
    description: "Warm stone surfaces with sharp architectural ink",
    theme: {
      colors: {
        primary: "#111827",
        secondary: "#334155",
        accent: "#2563EB",
        background: "#FCFCFD",
        surface: "#F3F4F6",
        text: "#111827",
        textMuted: "#6B7280",
        border: "#E5E7EB",
      },
      fonts: {
        heading: "'Inter', system-ui, sans-serif",
        body: "'Inter', system-ui, sans-serif",
        mono: "ui-monospace, SFMono-Regular, monospace",
      },
      radius: "8px",
    },
  },
  {
    id: "warm-atelier",
    name: "Warm Atelier",
    description: "Soft ivory canvas, serif display headings, terracotta accent",
    theme: {
      colors: {
        primary: "#C2410C",
        secondary: "#431407",
        accent: "#EA580C",
        background: "#FFFAF5",
        surface: "#FFF1E6",
        text: "#292524",
        textMuted: "#78716C",
        border: "#E7DDD3",
      },
      fonts: {
        heading: "'Playfair Display', Georgia, serif",
        body: "'Inter', system-ui, sans-serif",
        mono: "ui-monospace, SFMono-Regular, monospace",
      },
      radius: "16px",
    },
  },
];

function makeGlobalHeader(brandName: string, theme: ThemeTokens): CanvasNode {
  return {
    id: uid("hdr"),
    type: "navbar",
    name: "Global Header",
    props: {
      brandName,
      sticky: true,
      showCart: true,
      showAccount: true,
      links: [
        { label: "Home", href: "/" },
        { label: "Catalog", href: "/products" },
        { label: "About", href: "/about" },
      ],
    },
    style: {
      backgroundColor: "rgba(255, 255, 255, 0.88)",
      color: theme.colors.text,
      borderColor: theme.colors.border,
      borderWidth: "1px",
      paddingTop: "14px",
      paddingBottom: "14px",
      paddingLeft: "24px",
      paddingRight: "24px",
    },
  };
}

function makeGlobalFooter(brandName: string, theme: ThemeTokens): CanvasNode {
  return {
    id: uid("ftr"),
    type: "footer",
    name: "Global Footer",
    props: {
      brandName,
      tagline: "Precision commerce. Built for everyday longevity.",
      copyright: `© ${new Date().getFullYear()} ${brandName}. All rights reserved.`,
      columns: [
        {
          title: "Shop",
          links: [
            { label: "All Products", href: "/products" },
            { label: "New Releases", href: "/products" },
          ],
        },
        {
          title: "Company",
          links: [
            { label: "About Studio", href: "/about" },
            { label: "Shipping & Returns", href: "/about" },
          ],
        },
      ],
    },
    style: {
      backgroundColor: theme.colors.surface,
      color: theme.colors.text,
      borderColor: theme.colors.border,
      borderWidth: "1px",
      paddingTop: "56px",
      paddingBottom: "40px",
      paddingLeft: "24px",
      paddingRight: "24px",
    },
  };
}

function buildProductsPage(theme: ThemeTokens): StorefrontPage {
  return {
    id: uid("page"),
    slug: "/products",
    title: "Catalog",
    kind: "products",
    meta: {
      title: "Catalog",
      description: "Browse the complete product collection.",
    },
    root: {
      id: uid("root"),
      type: "section",
      name: "Page Root",
      props: {},
      style: {
        display: "flex",
        flexDirection: "column",
        backgroundColor: theme.colors.background,
      },
      children: [
        {
          id: uid("sec"),
          type: "section",
          name: "Catalog Header",
          props: {},
          style: {
            paddingTop: "56px",
            paddingBottom: "28px",
            paddingLeft: "24px",
            paddingRight: "24px",
            backgroundColor: theme.colors.surface,
            borderWidth: "1px",
            borderColor: theme.colors.border,
          },
          children: [
            {
              id: uid("cnt"),
              type: "container",
              name: "Header Inner",
              props: {},
              style: {
                maxWidth: "1280px",
                marginLeft: "auto",
                marginRight: "auto",
                display: "flex",
                flexDirection: "column",
                gap: "10px",
              },
              children: [
                {
                  id: uid("bdg"),
                  type: "badge",
                  name: "Catalog Eyebrow",
                  props: { text: "CATALOG // ALL RELEASES" },
                  style: {
                    backgroundColor: "#FFFFFF",
                    color: theme.colors.text,
                    borderColor: theme.colors.border,
                    borderWidth: "1px",
                    borderRadius: "9999px",
                    paddingTop: "4px",
                    paddingBottom: "4px",
                    paddingLeft: "12px",
                    paddingRight: "12px",
                    fontSize: "11px",
                    fontWeight: "600",
                    letterSpacing: "0.08em",
                    width: "fit-content",
                  },
                },
                {
                  id: uid("hdg"),
                  type: "heading",
                  name: "Catalog Title",
                  props: { text: "All Products", level: "h1" },
                  style: {
                    fontFamily: theme.fonts.heading,
                    fontSize: "40px",
                    fontWeight: "700",
                    letterSpacing: "-0.03em",
                    lineHeight: "1.1",
                    color: theme.colors.text,
                  },
                  responsive: {
                    mobile: { fontSize: "30px" },
                  },
                },
                {
                  id: uid("txt"),
                  type: "text",
                  name: "Catalog Subtitle",
                  props: {
                    text: "Engineered essentials, apparel, and hardware ready to ship.",
                  },
                  style: {
                    fontSize: "16px",
                    color: theme.colors.textMuted,
                    maxWidth: "600px",
                  },
                },
              ],
            },
          ],
        },
        {
          id: uid("sec"),
          type: "section",
          name: "Catalog Listing",
          props: {},
          style: {
            paddingTop: "32px",
            paddingBottom: "72px",
            paddingLeft: "24px",
            paddingRight: "24px",
          },
          children: [
            {
              id: uid("cnt"),
              type: "container",
              name: "Listing Container",
              props: {},
              style: {
                maxWidth: "1280px",
                marginLeft: "auto",
                marginRight: "auto",
                display: "flex",
                flexDirection: "column",
                gap: "28px",
              },
              children: [
                {
                  id: uid("flt"),
                  type: "product_filters",
                  name: "Filter & Sort Bar",
                  props: {
                    showSearch: true,
                    showPriceFilter: true,
                    showTypeFilter: true,
                    showSort: true,
                  },
                  style: {
                    backgroundColor: theme.colors.surface,
                    borderRadius: theme.radius,
                    paddingTop: "16px",
                    paddingBottom: "16px",
                    paddingLeft: "20px",
                    paddingRight: "20px",
                  },
                },
                {
                  id: uid("grd"),
                  type: "product_grid",
                  name: "Catalog Grid",
                  props: {
                    columns: 4,
                    limit: 16,
                    sortOrder: "newest_first",
                    showPrice: true,
                    showVariantCount: true,
                    cardStyle: "bordered",
                  },
                  style: {},
                },
              ],
            },
          ],
        },
      ],
    },
  };
}

function buildProductDetailPage(theme: ThemeTokens): StorefrontPage {
  return {
    id: uid("page"),
    slug: "/products/:productId",
    title: "Product Detail",
    kind: "product_detail",
    meta: {
      title: "Product Details",
      description: "Inspect specifications, variants, and add to bag.",
    },
    root: {
      id: uid("root"),
      type: "section",
      name: "Page Root",
      props: {},
      style: {
        display: "flex",
        flexDirection: "column",
        backgroundColor: theme.colors.background,
      },
      children: [
        {
          id: uid("sec"),
          type: "section",
          name: "Product Main",
          props: {},
          style: {
            paddingTop: "48px",
            paddingBottom: "64px",
            paddingLeft: "24px",
            paddingRight: "24px",
          },
          children: [
            {
              id: uid("cnt"),
              type: "container",
              name: "Detail Container",
              props: {},
              style: {
                maxWidth: "1240px",
                marginLeft: "auto",
                marginRight: "auto",
                display: "flex",
                flexDirection: "column",
                gap: "56px",
              },
              children: [
                {
                  id: uid("grd"),
                  type: "grid",
                  name: "2-Col Product Split",
                  props: {},
                  style: {
                    display: "grid",
                    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                    gap: "48px",
                    alignItems: "flex-start",
                  },
                  responsive: {
                    tablet: { gap: "32px" },
                    mobile: {
                      gridTemplateColumns: "repeat(1, minmax(0, 1fr))",
                      gap: "28px",
                    },
                  },
                  children: [
                    {
                      id: uid("gal"),
                      type: "product_gallery",
                      name: "Product Gallery",
                      props: {
                        aspect: "square",
                        showThumbnails: true,
                        zoomOnClick: true,
                      },
                      style: {},
                    },
                    {
                      id: uid("buy"),
                      type: "product_buy_box",
                      name: "Buy Box",
                      props: {
                        showSku: true,
                        showStockStatus: true,
                        showQuantity: true,
                        buttonText: "Add to Cart",
                      },
                      style: {},
                    },
                  ],
                },
                {
                  id: uid("tabs"),
                  type: "product_tabs",
                  name: "Product Specs Tabs",
                  props: {
                    tabs: [
                      {
                        id: "desc",
                        label: "Overview",
                        content:
                          "Precision-crafted piece built with durable materials for everyday utility.",
                      },
                      {
                        id: "ship",
                        label: "Shipping & Warranty",
                        content:
                          "Dispatches within 24 hours with 14-day hassle-free returns and quality guarantee.",
                      },
                    ],
                  },
                  style: {},
                },
                {
                  id: uid("rel"),
                  type: "related_products",
                  name: "Related Products",
                  props: {
                    title: "More from the Studio",
                    limit: 4,
                    columns: 4,
                  },
                  style: {},
                },
              ],
            },
          ],
        },
      ],
    },
  };
}

function buildAboutCustomPage(
  brandName: string,
  theme: ThemeTokens,
): StorefrontPage {
  return {
    id: uid("page"),
    slug: "/about",
    title: "About",
    kind: "custom",
    meta: {
      title: `About ${brandName}`,
      description: `The philosophy and craft behind ${brandName}.`,
    },
    root: {
      id: uid("root"),
      type: "section",
      name: "Page Root",
      props: {},
      style: {
        display: "flex",
        flexDirection: "column",
        backgroundColor: theme.colors.background,
      },
      children: [
        {
          id: uid("sec"),
          type: "section",
          name: "Manifesto Hero",
          props: {},
          style: {
            paddingTop: "80px",
            paddingBottom: "64px",
            paddingLeft: "24px",
            paddingRight: "24px",
            backgroundColor: theme.colors.surface,
          },
          children: [
            {
              id: uid("cnt"),
              type: "container",
              name: "About Inner",
              props: {},
              style: {
                maxWidth: "820px",
                marginLeft: "auto",
                marginRight: "auto",
                display: "flex",
                flexDirection: "column",
                gap: "20px",
              },
              children: [
                {
                  id: uid("bdg"),
                  type: "badge",
                  name: "Manifesto Eyebrow",
                  props: { text: "STUDIO MANIFESTO" },
                  style: {
                    backgroundColor: theme.colors.accent,
                    color: "#FFFFFF",
                    borderRadius: "9999px",
                    paddingTop: "4px",
                    paddingBottom: "4px",
                    paddingLeft: "12px",
                    paddingRight: "12px",
                    fontSize: "11px",
                    fontWeight: "700",
                    width: "fit-content",
                  },
                },
                {
                  id: uid("hdg"),
                  type: "heading",
                  name: "About Headline",
                  props: {
                    text: "Less noise. Better materials. Designed to outlast trends.",
                    level: "h1",
                  },
                  style: {
                    fontFamily: theme.fonts.heading,
                    fontSize: "44px",
                    fontWeight: "700",
                    letterSpacing: "-0.03em",
                    lineHeight: "1.1",
                    color: theme.colors.text,
                  },
                  responsive: { mobile: { fontSize: "32px" } },
                },
                {
                  id: uid("txt"),
                  type: "text",
                  name: "Story Body",
                  props: {
                    text: `${brandName} exists to make everyday objects and wardrobe essentials with uncompromising build quality, honest pricing, and zero clutter.`,
                  },
                  style: {
                    fontSize: "17px",
                    lineHeight: "1.7",
                    color: theme.colors.textMuted,
                  },
                },
                {
                  id: uid("btn"),
                  type: "button",
                  name: "Browse CTA",
                  props: {
                    label: "Explore Catalog",
                    href: "/products",
                    variant: "primary",
                  },
                  style: {
                    width: "fit-content",
                    marginTop: "8px",
                  },
                },
              ],
            },
          ],
        },
      ],
    },
  };
}

function buildTechStudioHome(
  brandName: string,
  theme: ThemeTokens,
): StorefrontPage {
  return {
    id: uid("page"),
    slug: "/",
    title: "Home",
    kind: "home",
    meta: {
      title: `${brandName} — Studio`,
      description: "Precision essentials, hardware, and apparel.",
    },
    root: {
      id: uid("root"),
      type: "section",
      name: "Page Root",
      props: {},
      style: {
        display: "flex",
        flexDirection: "column",
        backgroundColor: theme.colors.background,
      },
      children: [
        // 1. Minimalist Tech Split Hero
        {
          id: uid("sec"),
          type: "section",
          name: "Hero Section",
          props: {},
          style: {
            paddingTop: "72px",
            paddingBottom: "72px",
            paddingLeft: "24px",
            paddingRight: "24px",
            backgroundColor: theme.colors.background,
            borderWidth: "1px",
            borderColor: theme.colors.border,
          },
          responsive: {
            mobile: { paddingTop: "40px", paddingBottom: "48px" },
          },
          children: [
            {
              id: uid("grd"),
              type: "grid",
              name: "Hero Split Grid",
              props: {},
              style: {
                maxWidth: "1280px",
                marginLeft: "auto",
                marginRight: "auto",
                display: "grid",
                gridTemplateColumns: "1.15fr 0.85fr",
                gap: "48px",
                alignItems: "center",
              },
              responsive: {
                tablet: {
                  gridTemplateColumns: "1fr",
                  gap: "32px",
                },
                mobile: {
                  gridTemplateColumns: "1fr",
                  gap: "24px",
                },
              },
              children: [
                {
                  id: uid("stk"),
                  type: "stack",
                  name: "Hero Copy Stack",
                  props: {},
                  style: {
                    display: "flex",
                    flexDirection: "column",
                    gap: "20px",
                    alignItems: "flex-start",
                  },
                  children: [
                    {
                      id: uid("bdg"),
                      type: "badge",
                      name: "Series Tag",
                      props: { text: "SERIES 01 // 2026 RELEASE" },
                      style: {
                        backgroundColor: theme.colors.surface,
                        color: theme.colors.text,
                        borderColor: theme.colors.border,
                        borderWidth: "1px",
                        borderRadius: "9999px",
                        paddingTop: "5px",
                        paddingBottom: "5px",
                        paddingLeft: "12px",
                        paddingRight: "12px",
                        fontSize: "11px",
                        fontWeight: "600",
                        letterSpacing: "0.08em",
                      },
                    },
                    {
                      id: uid("hdg"),
                      type: "heading",
                      name: "Display Headline",
                      props: {
                        text: "Objects Built for Daily Precision.",
                        level: "h1",
                      },
                      style: {
                        fontFamily: theme.fonts.heading,
                        fontSize: "58px",
                        fontWeight: "700",
                        lineHeight: "1.03",
                        letterSpacing: "-0.04em",
                        color: theme.colors.text,
                      },
                      responsive: {
                        tablet: { fontSize: "44px" },
                        mobile: { fontSize: "34px" },
                      },
                    },
                    {
                      id: uid("txt"),
                      type: "text",
                      name: "Hero Subcopy",
                      props: {
                        text: `${brandName} pairs industrial-grade materials with stripped-back silhouettes. Zero clutter, built to endure.`,
                      },
                      style: {
                        fontSize: "17px",
                        lineHeight: "1.6",
                        color: theme.colors.textMuted,
                        maxWidth: "520px",
                      },
                    },
                    {
                      id: uid("stk"),
                      type: "stack",
                      name: "CTA Row",
                      props: {},
                      style: {
                        display: "flex",
                        flexDirection: "row",
                        flexWrap: "wrap",
                        gap: "12px",
                        marginTop: "8px",
                      },
                      children: [
                        {
                          id: uid("btn"),
                          type: "button",
                          name: "Primary CTA",
                          props: {
                            label: "Shop Catalog",
                            href: "/products",
                            variant: "primary",
                          },
                          style: {},
                        },
                        {
                          id: uid("btn"),
                          type: "button",
                          name: "Secondary CTA",
                          props: {
                            label: "Studio Manifesto",
                            href: "/about",
                            variant: "outline",
                          },
                          style: {},
                        },
                      ],
                    },
                  ],
                },
                {
                  id: uid("cnt"),
                  type: "container",
                  name: "Hero Visual Frame",
                  props: {},
                  style: {
                    position: "relative",
                    borderRadius: "18px",
                    overflow: "hidden",
                    backgroundColor: theme.colors.surface,
                    borderWidth: "1px",
                    borderColor: theme.colors.border,
                    minHeight: "440px",
                  },
                  responsive: {
                    mobile: { minHeight: "300px" },
                  },
                  children: [
                    {
                      id: uid("img"),
                      type: "image",
                      name: "Hero Photography",
                      props: {
                        src: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1400&q=85",
                        alt: "Studio showcase",
                      },
                      style: {
                        width: "100%",
                        height: "440px",
                      },
                      responsive: {
                        mobile: { height: "300px" },
                      },
                    },
                    {
                      id: uid("bdg"),
                      type: "badge",
                      name: "Floating Drop Pill",
                      props: { text: "● IN STOCK NOW" },
                      style: {
                        position: "absolute",
                        top: "18px",
                        left: "18px",
                        zIndex: 5,
                        backgroundColor: "rgba(10,10,10,0.85)",
                        color: "#FFFFFF",
                        borderRadius: "9999px",
                        paddingTop: "6px",
                        paddingBottom: "6px",
                        paddingLeft: "12px",
                        paddingRight: "12px",
                        fontSize: "11px",
                        fontWeight: "600",
                        letterSpacing: "0.06em",
                      },
                    },
                  ],
                },
              ],
            },
          ],
        },

        // 2. Bento Highlights Strip
        {
          id: uid("sec"),
          type: "section",
          name: "Bento Highlights",
          props: {},
          style: {
            paddingTop: "56px",
            paddingBottom: "24px",
            paddingLeft: "24px",
            paddingRight: "24px",
          },
          children: [
            {
              id: uid("grd"),
              type: "grid",
              name: "3-Col Bento Grid",
              props: {},
              style: {
                maxWidth: "1280px",
                marginLeft: "auto",
                marginRight: "auto",
                display: "grid",
                gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                gap: "16px",
              },
              responsive: {
                mobile: {
                  gridTemplateColumns: "repeat(1, minmax(0, 1fr))",
                },
              },
              children: [
                {
                  id: uid("cnt"),
                  type: "container",
                  name: "Bento Card 01",
                  props: {},
                  style: {
                    backgroundColor: theme.colors.surface,
                    borderRadius: theme.radius,
                    paddingTop: "24px",
                    paddingBottom: "24px",
                    paddingLeft: "24px",
                    paddingRight: "24px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                  },
                  children: [
                    {
                      id: uid("bdg"),
                      type: "badge",
                      name: "Spec 01",
                      props: { text: "01 // MATERIALS" },
                      style: {
                        color: theme.colors.accent,
                        backgroundColor: "transparent",
                        fontSize: "11px",
                        fontWeight: "700",
                        letterSpacing: "0.08em",
                      },
                    },
                    {
                      id: uid("hdg"),
                      type: "heading",
                      name: "Bento Title 1",
                      props: { text: "Grade-A Hardware", level: "h3" },
                      style: {
                        fontSize: "18px",
                        fontWeight: "600",
                        color: theme.colors.text,
                      },
                    },
                    {
                      id: uid("txt"),
                      type: "text",
                      name: "Bento Copy 1",
                      props: {
                        text: "Anodized finishes, organic cotton, and vegetable-tanned leathers.",
                      },
                      style: {
                        fontSize: "13px",
                        lineHeight: "1.55",
                        color: theme.colors.textMuted,
                      },
                    },
                  ],
                },
                {
                  id: uid("cnt"),
                  type: "container",
                  name: "Bento Card 02",
                  props: {},
                  style: {
                    backgroundColor: theme.colors.surface,
                    borderRadius: theme.radius,
                    paddingTop: "24px",
                    paddingBottom: "24px",
                    paddingLeft: "24px",
                    paddingRight: "24px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                  },
                  children: [
                    {
                      id: uid("bdg"),
                      type: "badge",
                      name: "Spec 02",
                      props: { text: "02 // DISPATCH" },
                      style: {
                        color: theme.colors.accent,
                        backgroundColor: "transparent",
                        fontSize: "11px",
                        fontWeight: "700",
                        letterSpacing: "0.08em",
                      },
                    },
                    {
                      id: uid("hdg"),
                      type: "heading",
                      name: "Bento Title 2",
                      props: { text: "24-Hour Fulfillment", level: "h3" },
                      style: {
                        fontSize: "18px",
                        fontWeight: "600",
                        color: theme.colors.text,
                      },
                    },
                    {
                      id: uid("txt"),
                      type: "text",
                      name: "Bento Copy 2",
                      props: {
                        text: "Tracked nationwide delivery with instant email status updates.",
                      },
                      style: {
                        fontSize: "13px",
                        lineHeight: "1.55",
                        color: theme.colors.textMuted,
                      },
                    },
                  ],
                },
                {
                  id: uid("cnt"),
                  type: "container",
                  name: "Bento Card 03",
                  props: {},
                  style: {
                    backgroundColor: "#0A0A0A",
                    color: "#FFFFFF",
                    borderRadius: theme.radius,
                    paddingTop: "24px",
                    paddingBottom: "24px",
                    paddingLeft: "24px",
                    paddingRight: "24px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                  },
                  children: [
                    {
                      id: uid("bdg"),
                      type: "badge",
                      name: "Spec 03",
                      props: { text: "03 // GUARANTEE" },
                      style: {
                        color: theme.colors.accent,
                        backgroundColor: "transparent",
                        fontSize: "11px",
                        fontWeight: "700",
                        letterSpacing: "0.08em",
                      },
                    },
                    {
                      id: uid("hdg"),
                      type: "heading",
                      name: "Bento Title 3",
                      props: { text: "Verified Paystack Checkout", level: "h3" },
                      style: {
                        fontSize: "18px",
                        fontWeight: "600",
                        color: "#FFFFFF",
                      },
                    },
                    {
                      id: uid("txt"),
                      type: "text",
                      name: "Bento Copy 3",
                      props: {
                        text: "Encrypted payments and 14-day hassle-free returns on all items.",
                      },
                      style: {
                        fontSize: "13px",
                        lineHeight: "1.55",
                        color: "#A1A1AA",
                      },
                    },
                  ],
                },
              ],
            },
          ],
        },

        // 3. Featured Product Grid
        {
          id: uid("sec"),
          type: "section",
          name: "Featured Products Section",
          props: {},
          style: {
            paddingTop: "56px",
            paddingBottom: "64px",
            paddingLeft: "24px",
            paddingRight: "24px",
          },
          children: [
            {
              id: uid("cnt"),
              type: "container",
              name: "Products Header & Grid",
              props: {},
              style: {
                maxWidth: "1280px",
                marginLeft: "auto",
                marginRight: "auto",
                display: "flex",
                flexDirection: "column",
                gap: "28px",
              },
              children: [
                {
                  id: uid("stk"),
                  type: "stack",
                  name: "Section Title Bar",
                  props: {},
                  style: {
                    display: "flex",
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "flex-end",
                    flexWrap: "wrap",
                    gap: "12px",
                  },
                  children: [
                    {
                      id: uid("stk"),
                      type: "stack",
                      name: "Title Copy",
                      props: {},
                      style: {
                        display: "flex",
                        flexDirection: "column",
                        gap: "6px",
                      },
                      children: [
                        {
                          id: uid("hdg"),
                          type: "heading",
                          name: "Section Heading",
                          props: { text: "Featured Releases", level: "h2" },
                          style: {
                            fontSize: "30px",
                            fontWeight: "700",
                            letterSpacing: "-0.03em",
                            color: theme.colors.text,
                          },
                        },
                        {
                          id: uid("txt"),
                          type: "text",
                          name: "Section Subhead",
                          props: {
                            text: "Curated drops ready for immediate dispatch.",
                          },
                          style: {
                            fontSize: "14px",
                            color: theme.colors.textMuted,
                          },
                        },
                      ],
                    },
                    {
                      id: uid("btn"),
                      type: "button",
                      name: "View All Link",
                      props: {
                        label: "View All →",
                        href: "/products",
                        variant: "outline",
                      },
                      style: {},
                    },
                  ],
                },
                {
                  id: uid("grd"),
                  type: "product_grid",
                  name: "Featured Grid",
                  props: {
                    columns: 4,
                    limit: 8,
                    sortOrder: "newest_first",
                    showPrice: true,
                    showVariantCount: true,
                    cardStyle: "bordered",
                  },
                  style: {},
                },
              ],
            },
          ],
        },

        // 4. Dark Newsletter Band
        {
          id: uid("sec"),
          type: "section",
          name: "Newsletter Band",
          props: {},
          style: {
            paddingTop: "64px",
            paddingBottom: "64px",
            paddingLeft: "24px",
            paddingRight: "24px",
            backgroundColor: "#0A0A0A",
            color: "#FFFFFF",
          },
          children: [
            {
              id: uid("cnt"),
              type: "container",
              name: "Newsletter Container",
              props: {},
              style: {
                maxWidth: "640px",
                marginLeft: "auto",
                marginRight: "auto",
              },
              children: [
                {
                  id: uid("nws"),
                  type: "newsletter",
                  name: "Release Dispatch Signup",
                  props: {
                    title: "Get Release Dispatches",
                    subtitle:
                      "Be first to hear when limited hardware and apparel restock.",
                    placeholder: "name@domain.com",
                    buttonText: "Subscribe",
                  },
                  style: {
                    color: "#FFFFFF",
                  },
                },
              ],
            },
          ],
        },
      ],
    },
  };
}

export interface StorefrontTemplate {
  id: string;
  name: string;
  description: string;
  badge?: string;
  build: (storefrontId: string, storefrontName: string) => StorefrontDesign;
}

function makeTemplate(
  id: string,
  name: string,
  description: string,
  presetId: string,
  badge?: string,
): StorefrontTemplate {
  const preset =
    THEME_PRESETS.find((t) => t.id === presetId) ?? THEME_PRESETS[0];
  return {
    id,
    name,
    description,
    badge,
    build: (storefrontId, storefrontName) => {
      const theme = structuredClone(preset.theme);
      const brand = storefrontName || "Oja Studio";
      const home = buildTechStudioHome(brand, theme);
      if (id === "editorial-dtc") {
        // Customise copy for Editorial DTC
        const h1 = findFirstHeading(home.root);
        if (h1) h1.props.text = "Modern Wardrobe & Daily Carry.";
      } else if (id === "warm-atelier") {
        const h1 = findFirstHeading(home.root);
        if (h1) h1.props.text = "Crafted Objects for Warm Living.";
      }
      return {
        version: "2.0",
        storefrontId,
        storefrontName: brand,
        theme,
        globals: {
          header: makeGlobalHeader(brand, theme),
          footer: makeGlobalFooter(brand, theme),
        },
        pages: [
          home,
          buildProductsPage(theme),
          buildProductDetailPage(theme),
          buildAboutCustomPage(brand, theme),
        ],
      };
    },
  };
}

function findFirstHeading(node: CanvasNode): CanvasNode | null {
  if (node.type === "heading") return node;
  for (const child of node.children ?? []) {
    const found = findFirstHeading(child);
    if (found) return found;
  }
  return null;
}

export const STOREFRONT_TEMPLATES: StorefrontTemplate[] = [
  makeTemplate(
    "tech-studio",
    "Minimalist Tech Studio",
    "Monochrome surfaces, oversized display type, bento highlights, and crisp product cards.",
    "tech-studio",
    "Default",
  ),
  makeTemplate(
    "editorial-dtc",
    "Modern Editorial DTC",
    "Clean gallery lookbook with cool slate surfaces and cobalt accents.",
    "editorial-dtc",
  ),
  makeTemplate(
    "warm-atelier",
    "Warm Atelier",
    "Ivory canvas with editorial serif headings and terracotta highlights.",
    "warm-atelier",
  ),
];

export function createDefaultDesign(
  storefrontId = "unknown",
  storefrontName = "Oja Studio",
): StorefrontDesign {
  return STOREFRONT_TEMPLATES[0].build(storefrontId, storefrontName);
}

export interface PaletteItem {
  type: NodeType;
  category: "layout" | "element" | "commerce";
  label: string;
  description: string;
  create: () => CanvasNode;
}

export const ELEMENT_PALETTE: PaletteItem[] = [
  {
    type: "section",
    category: "layout",
    label: "Section",
    description: "Full-width band with padding & background",
    create: () => ({
      id: uid("sec"),
      type: "section",
      name: "Section",
      props: {},
      style: {
        paddingTop: "48px",
        paddingBottom: "48px",
        paddingLeft: "24px",
        paddingRight: "24px",
      },
      children: [],
    }),
  },
  {
    type: "container",
    category: "layout",
    label: "Container",
    description: "Centered max-width box for content",
    create: () => ({
      id: uid("cnt"),
      type: "container",
      name: "Container",
      props: {},
      style: {
        maxWidth: "1200px",
        marginLeft: "auto",
        marginRight: "auto",
        display: "flex",
        flexDirection: "column",
        gap: "16px",
        paddingTop: "16px",
        paddingBottom: "16px",
        paddingLeft: "16px",
        paddingRight: "16px",
      },
      children: [],
    }),
  },
  {
    type: "stack",
    category: "layout",
    label: "Flex Stack",
    description: "Horizontal or vertical flex layout",
    create: () => ({
      id: uid("stk"),
      type: "stack",
      name: "Stack",
      props: {},
      style: {
        display: "flex",
        flexDirection: "row",
        flexWrap: "wrap",
        gap: "16px",
        alignItems: "center",
      },
      children: [],
    }),
  },
  {
    type: "grid",
    category: "layout",
    label: "CSS Grid",
    description: "Responsive multi-column grid container",
    create: () => ({
      id: uid("grd"),
      type: "grid",
      name: "Grid",
      props: {},
      style: {
        display: "grid",
        gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
        gap: "24px",
      },
      responsive: {
        mobile: { gridTemplateColumns: "repeat(1, minmax(0, 1fr))" },
      },
      children: [],
    }),
  },
  {
    type: "heading",
    category: "element",
    label: "Heading",
    description: "Display or section heading (double-click to edit)",
    create: () => ({
      id: uid("hdg"),
      type: "heading",
      name: "Heading",
      props: { text: "Section Headline", level: "h2" },
      style: {
        fontSize: "32px",
        fontWeight: "700",
        letterSpacing: "-0.02em",
        lineHeight: "1.15",
      },
    }),
  },
  {
    type: "text",
    category: "element",
    label: "Text",
    description: "Paragraph copy (double-click to edit)",
    create: () => ({
      id: uid("txt"),
      type: "text",
      name: "Text Block",
      props: { text: "Add concise editorial copy to describe this section." },
      style: {
        fontSize: "15px",
        lineHeight: "1.6",
        color: "#6E6E73",
      },
    }),
  },
  {
    type: "button",
    category: "element",
    label: "Button",
    description: "Primary, secondary, or outline action link",
    create: () => ({
      id: uid("btn"),
      type: "button",
      name: "Button",
      props: { label: "Explore Now", href: "/products", variant: "primary" },
      style: { width: "fit-content" },
    }),
  },
  {
    type: "image",
    category: "element",
    label: "Image",
    description: "Responsive photo or visual banner",
    create: () => ({
      id: uid("img"),
      type: "image",
      name: "Image",
      props: {
        src: "https://images.unsplash.com/photo-1441984904996-e0b6ba687e04?auto=format&fit=crop&w=1200&q=80",
        alt: "Product lifestyle",
      },
      style: {
        width: "100%",
        height: "320px",
        borderRadius: "12px",
      },
    }),
  },
  {
    type: "badge",
    category: "element",
    label: "Badge / Tag",
    description: "Compact pill or floating label",
    create: () => ({
      id: uid("bdg"),
      type: "badge",
      name: "Badge",
      props: { text: "NEW RELEASE" },
      style: {
        backgroundColor: "#F5F5F7",
        color: "#0A0A0A",
        borderRadius: "9999px",
        paddingTop: "4px",
        paddingBottom: "4px",
        paddingLeft: "12px",
        paddingRight: "12px",
        fontSize: "11px",
        fontWeight: "600",
        letterSpacing: "0.06em",
        width: "fit-content",
      },
    }),
  },
  {
    type: "divider",
    category: "element",
    label: "Divider",
    description: "Hairline horizontal separator",
    create: () => ({
      id: uid("div"),
      type: "divider",
      name: "Divider",
      props: {},
      style: { width: "100%", borderColor: "#E5E5EA", borderWidth: "1px" },
    }),
  },
  {
    type: "spacer",
    category: "element",
    label: "Spacer",
    description: "Vertical breathing room",
    create: () => ({
      id: uid("spc"),
      type: "spacer",
      name: "Spacer",
      props: {},
      style: { height: "40px" },
    }),
  },
  {
    type: "product_grid",
    category: "commerce",
    label: "Product Grid",
    description: "Live storefront catalog grid",
    create: () => ({
      id: uid("pgrd"),
      type: "product_grid",
      name: "Product Grid",
      props: {
        columns: 4,
        limit: 8,
        sortOrder: "newest_first",
        showPrice: true,
        showVariantCount: true,
        cardStyle: "bordered",
      },
      style: {},
    }),
  },
  {
    type: "product_carousel",
    category: "commerce",
    label: "Product Carousel",
    description: "Horizontal scrollable product strip",
    create: () => ({
      id: uid("pcar"),
      type: "product_carousel",
      name: "Product Carousel",
      props: { limit: 8, showPrice: true },
      style: {},
    }),
  },
  {
    type: "product_filters",
    category: "commerce",
    label: "Filter & Sort Bar",
    description: "Interactive search, price slider, type & sort",
    create: () => ({
      id: uid("pflt"),
      type: "product_filters",
      name: "Filter & Sort Bar",
      props: {
        showSearch: true,
        showPriceFilter: true,
        showTypeFilter: true,
        showSort: true,
      },
      style: {
        backgroundColor: "#F5F5F7",
        borderRadius: "12px",
        paddingTop: "16px",
        paddingBottom: "16px",
        paddingLeft: "20px",
        paddingRight: "20px",
      },
    }),
  },
  {
    type: "newsletter",
    category: "commerce",
    label: "Newsletter Form",
    description: "Email capture form block",
    create: () => ({
      id: uid("nws"),
      type: "newsletter",
      name: "Newsletter",
      props: {
        title: "Stay Updated",
        subtitle: "Subscribe for early access to new drops.",
        placeholder: "you@domain.com",
        buttonText: "Subscribe",
      },
      style: {},
    }),
  },
];

export interface SectionPreset {
  id: string;
  label: string;
  description: string;
  create: () => CanvasNode;
}

export const SECTION_PRESETS: SectionPreset[] = [
  {
    id: "split-feature",
    label: "50/50 Feature Split",
    description: "Image + headline + CTA side-by-side",
    create: () =>
      cloneNodeWithFreshIds({
        id: "preset_split",
        type: "section",
        name: "Feature Split",
        props: {},
        style: {
          paddingTop: "56px",
          paddingBottom: "56px",
          paddingLeft: "24px",
          paddingRight: "24px",
          backgroundColor: "#F5F5F7",
        },
        children: [
          {
            id: "preset_split_grid",
            type: "grid",
            name: "Split Grid",
            props: {},
            style: {
              maxWidth: "1200px",
              marginLeft: "auto",
              marginRight: "auto",
              display: "grid",
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              gap: "40px",
              alignItems: "center",
            },
            responsive: {
              mobile: { gridTemplateColumns: "repeat(1, minmax(0, 1fr))" },
            },
            children: [
              {
                id: "preset_split_img",
                type: "image",
                name: "Feature Image",
                props: {
                  src: "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1200&q=80",
                  alt: "Editorial lookbook",
                },
                style: { width: "100%", height: "360px", borderRadius: "14px" },
              },
              {
                id: "preset_split_copy",
                type: "stack",
                name: "Feature Copy",
                props: {},
                style: {
                  display: "flex",
                  flexDirection: "column",
                  gap: "16px",
                },
                children: [
                  {
                    id: "preset_split_badge",
                    type: "badge",
                    name: "Label",
                    props: { text: "CRAFT & DESIGN" },
                    style: {
                      backgroundColor: "#FFFFFF",
                      color: "#0A0A0A",
                      borderRadius: "9999px",
                      paddingTop: "4px",
                      paddingBottom: "4px",
                      paddingLeft: "12px",
                      paddingRight: "12px",
                      fontSize: "11px",
                      fontWeight: "600",
                      width: "fit-content",
                    },
                  },
                  {
                    id: "preset_split_h",
                    type: "heading",
                    name: "Headline",
                    props: { text: "Designed Without Excess.", level: "h2" },
                    style: {
                      fontSize: "34px",
                      fontWeight: "700",
                      letterSpacing: "-0.03em",
                      lineHeight: "1.1",
                    },
                  },
                  {
                    id: "preset_split_t",
                    type: "text",
                    name: "Body",
                    props: {
                      text: "Every seam, finish, and proportion is tuned for durability and tactile clarity.",
                    },
                    style: { fontSize: "15px", lineHeight: "1.6", color: "#6E6E73" },
                  },
                  {
                    id: "preset_split_btn",
                    type: "button",
                    name: "Action",
                    props: {
                      label: "Read Story",
                      href: "/about",
                      variant: "primary",
                    },
                    style: { width: "fit-content" },
                  },
                ],
              },
            ],
          },
        ],
      }),
  },
  {
    id: "testimonial-trio",
    label: "3-Column Reviews",
    description: "Customer quotes in a responsive bento grid",
    create: () =>
      cloneNodeWithFreshIds({
        id: "preset_rev",
        type: "section",
        name: "Customer Reviews",
        props: {},
        style: {
          paddingTop: "56px",
          paddingBottom: "56px",
          paddingLeft: "24px",
          paddingRight: "24px",
        },
        children: [
          {
            id: "preset_rev_grid",
            type: "grid",
            name: "Reviews Grid",
            props: {},
            style: {
              maxWidth: "1280px",
              marginLeft: "auto",
              marginRight: "auto",
              display: "grid",
              gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
              gap: "16px",
            },
            responsive: {
              mobile: { gridTemplateColumns: "repeat(1, minmax(0, 1fr))" },
            },
            children: [
              {
                id: "rev_1",
                type: "container",
                name: "Review 1",
                props: {},
                style: {
                  backgroundColor: "#F5F5F7",
                  borderRadius: "12px",
                  paddingTop: "24px",
                  paddingBottom: "24px",
                  paddingLeft: "24px",
                  paddingRight: "24px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                },
                children: [
                  {
                    id: "rev_1_q",
                    type: "text",
                    name: "Quote",
                    props: {
                      text: "“Build quality exceeded expectations and delivery arrived ahead of schedule.”",
                    },
                    style: { fontSize: "14px", lineHeight: "1.6", color: "#0A0A0A" },
                  },
                  {
                    id: "rev_1_a",
                    type: "badge",
                    name: "Author",
                    props: { text: "ADAEZE O. · VERIFIED BUYER" },
                    style: {
                      fontSize: "11px",
                      fontWeight: "600",
                      color: "#6E6E73",
                    },
                  },
                ],
              },
              {
                id: "rev_2",
                type: "container",
                name: "Review 2",
                props: {},
                style: {
                  backgroundColor: "#F5F5F7",
                  borderRadius: "12px",
                  paddingTop: "24px",
                  paddingBottom: "24px",
                  paddingLeft: "24px",
                  paddingRight: "24px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                },
                children: [
                  {
                    id: "rev_2_q",
                    type: "text",
                    name: "Quote",
                    props: {
                      text: "“Minimalist aesthetic, clean checkout, and zero compromises on fabric weight.”",
                    },
                    style: { fontSize: "14px", lineHeight: "1.6", color: "#0A0A0A" },
                  },
                  {
                    id: "rev_2_a",
                    type: "badge",
                    name: "Author",
                    props: { text: "TUNDE B. · REPEAT CUSTOMER" },
                    style: {
                      fontSize: "11px",
                      fontWeight: "600",
                      color: "#6E6E73",
                    },
                  },
                ],
              },
              {
                id: "rev_3",
                type: "container",
                name: "Review 3",
                props: {},
                style: {
                  backgroundColor: "#F5F5F7",
                  borderRadius: "12px",
                  paddingTop: "24px",
                  paddingBottom: "24px",
                  paddingLeft: "24px",
                  paddingRight: "24px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                },
                children: [
                  {
                    id: "rev_3_q",
                    type: "text",
                    name: "Quote",
                    props: {
                      text: "“Every detail feels intentional—from packaging to everyday wear.”",
                    },
                    style: { fontSize: "14px", lineHeight: "1.6", color: "#0A0A0A" },
                  },
                  {
                    id: "rev_3_a",
                    type: "badge",
                    name: "Author",
                    props: { text: "KEMI A. · VERIFIED BUYER" },
                    style: {
                      fontSize: "11px",
                      fontWeight: "600",
                      color: "#6E6E73",
                    },
                  },
                ],
              },
            ],
          },
        ],
      }),
  },
];
