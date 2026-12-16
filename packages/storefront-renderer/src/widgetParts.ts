import type { NodeType } from "./types";

export type WidgetPartControl =
  | "backgroundColor"
  | "color"
  | "borderColor"
  | "borderRadius"
  | "fontSize"
  | "fontWeight"
  | "padding";

export interface WidgetPartSpec {
  key: string;
  label: string;
  description: string;
  controls: WidgetPartControl[];
}

export const WIDGET_PARTS: Partial<Record<NodeType, WidgetPartSpec[]>> = {
  product_grid: [
    {
      key: "card",
      label: "Product Card",
      description: "Outer card surface, border, and corner radius",
      controls: ["backgroundColor", "borderColor", "borderRadius", "padding"],
    },
    {
      key: "image",
      label: "Product Image",
      description: "Image container background and corner radius",
      controls: ["backgroundColor", "borderRadius"],
    },
    {
      key: "title",
      label: "Product Title",
      description: "Product name typography and color",
      controls: ["color", "fontSize", "fontWeight"],
    },
    {
      key: "price",
      label: "Product Price",
      description: "Price label typography and color",
      controls: ["color", "fontSize", "fontWeight"],
    },
    {
      key: "badge",
      label: "Variant Badge",
      description: "Option count pill badge",
      controls: ["backgroundColor", "color", "borderRadius"],
    },
  ],
  product_carousel: [
    {
      key: "card",
      label: "Product Card",
      description: "Outer card surface, border, and corner radius",
      controls: ["backgroundColor", "borderColor", "borderRadius", "padding"],
    },
    {
      key: "image",
      label: "Product Image",
      description: "Image container background and corner radius",
      controls: ["backgroundColor", "borderRadius"],
    },
    {
      key: "title",
      label: "Product Title",
      description: "Product name typography and color",
      controls: ["color", "fontSize", "fontWeight"],
    },
    {
      key: "price",
      label: "Product Price",
      description: "Price label typography and color",
      controls: ["color", "fontSize", "fontWeight"],
    },
    {
      key: "badge",
      label: "Variant Badge",
      description: "Option count pill badge",
      controls: ["backgroundColor", "color", "borderRadius"],
    },
  ],
  related_products: [
    {
      key: "card",
      label: "Product Card",
      description: "Outer card surface, border, and corner radius",
      controls: ["backgroundColor", "borderColor", "borderRadius", "padding"],
    },
    {
      key: "image",
      label: "Product Image",
      description: "Image container background and corner radius",
      controls: ["backgroundColor", "borderRadius"],
    },
    {
      key: "title",
      label: "Product Title",
      description: "Product name typography and color",
      controls: ["color", "fontSize", "fontWeight"],
    },
    {
      key: "price",
      label: "Product Price",
      description: "Price label typography and color",
      controls: ["color", "fontSize", "fontWeight"],
    },
    {
      key: "badge",
      label: "Variant Badge",
      description: "Option count pill badge",
      controls: ["backgroundColor", "color", "borderRadius"],
    },
  ],
  product_filters: [
    {
      key: "search",
      label: "Search Input",
      description: "Keyword search input styling",
      controls: ["backgroundColor", "color", "borderColor", "borderRadius"],
    },
    {
      key: "typeToggle",
      label: "Type Filter Tabs",
      description: "All / Simple / Variable segmented tabs",
      controls: ["backgroundColor", "color", "borderRadius"],
    },
    {
      key: "sort",
      label: "Sort Dropdown",
      description: "Sort order selector",
      controls: ["backgroundColor", "color", "borderColor", "borderRadius"],
    },
  ],
  newsletter: [
    {
      key: "heading",
      label: "Heading",
      description: "Newsletter title typography",
      controls: ["color", "fontSize", "fontWeight"],
    },
    {
      key: "subtitle",
      label: "Subtitle",
      description: "Supporting description text",
      controls: ["color", "fontSize"],
    },
    {
      key: "firstName",
      label: "First Name Input",
      description: "Optional first name field when name collection is enabled",
      controls: ["backgroundColor", "color", "borderColor", "borderRadius"],
    },
    {
      key: "lastName",
      label: "Last Name Input",
      description: "Optional last name field when name collection is enabled",
      controls: ["backgroundColor", "color", "borderColor", "borderRadius"],
    },
    {
      key: "input",
      label: "Email Input",
      description: "Email input surface and radius",
      controls: ["backgroundColor", "color", "borderColor", "borderRadius"],
    },
    {
      key: "button",
      label: "Submit Button",
      description: "Subscribe button fill, text, and radius",
      controls: ["backgroundColor", "color", "borderRadius"],
    },
  ],
  navbar: [
    {
      key: "brand",
      label: "Brand Wordmark",
      description: "Store brand title in header",
      controls: ["color", "fontSize", "fontWeight"],
    },
    {
      key: "links",
      label: "Nav Links",
      description: "Navigation link row",
      controls: ["color", "fontSize", "fontWeight"],
    },
    {
      key: "actions",
      label: "Account & Cart",
      description: "Account and cart action icons",
      controls: ["color", "borderRadius"],
    },
  ],
  footer: [
    {
      key: "brand",
      label: "Brand Heading",
      description: "Footer brand title",
      controls: ["color", "fontSize", "fontWeight"],
    },
    {
      key: "tagline",
      label: "Tagline",
      description: "Footer supporting tagline",
      controls: ["color", "fontSize"],
    },
    {
      key: "links",
      label: "Footer Links",
      description: "Column navigation links",
      controls: ["color", "fontSize"],
    },
    {
      key: "copyright",
      label: "Copyright Bar",
      description: "Bottom copyright strip",
      controls: ["color", "borderColor", "fontSize"],
    },
  ],
  product_gallery: [
    {
      key: "mainImage",
      label: "Main Image",
      description: "Primary product photo container",
      controls: ["backgroundColor", "borderColor", "borderRadius"],
    },
    {
      key: "thumbnail",
      label: "Thumbnails",
      description: "Thumbnail selector tiles",
      controls: ["borderColor", "borderRadius"],
    },
  ],
  product_buy_box: [
    {
      key: "title",
      label: "Product Title",
      description: "Product title typography",
      controls: ["color", "fontSize", "fontWeight"],
    },
    {
      key: "price",
      label: "Product Price",
      description: "Product price typography",
      controls: ["color", "fontSize", "fontWeight"],
    },
    {
      key: "cta",
      label: "Add to Cart Button",
      description: "Primary checkout/cart button",
      controls: ["backgroundColor", "color", "borderRadius"],
    },
  ],
  product_tabs: [
    {
      key: "tab",
      label: "Tab Headers",
      description: "Product detail tab buttons",
      controls: ["color", "fontSize", "fontWeight"],
    },
    {
      key: "panel",
      label: "Tab Content",
      description: "Tab panel content area",
      controls: ["color", "fontSize", "padding"],
    },
  ],
};

export function getWidgetParts(type: NodeType): WidgetPartSpec[] {
  return WIDGET_PARTS[type] ?? [];
}

export function findWidgetPart(
  type: NodeType,
  partKey: string | null | undefined,
): WidgetPartSpec | undefined {
  if (!partKey) return undefined;
  return getWidgetParts(type).find((p) => p.key === partKey);
}
