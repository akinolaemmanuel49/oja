export type Breakpoint = "desktop" | "tablet" | "mobile";

export type PageKind = "home" | "products" | "product_detail" | "custom";

export type ContainerNodeType = "section" | "container" | "stack" | "grid";

export type PrimitiveNodeType =
  | "heading"
  | "text"
  | "button"
  | "image"
  | "badge"
  | "divider"
  | "spacer";

export type CommerceNodeType =
  | "navbar"
  | "footer"
  | "product_grid"
  | "product_carousel"
  | "product_filters"
  | "product_gallery"
  | "product_buy_box"
  | "product_tabs"
  | "related_products"
  | "newsletter";

export type NodeType =
  | ContainerNodeType
  | PrimitiveNodeType
  | CommerceNodeType;

export interface NodeStyle {
  display?: "block" | "flex" | "grid" | "inline-flex" | "none";
  flexDirection?: "row" | "column";
  flexWrap?: "nowrap" | "wrap";
  justifyContent?:
    | "flex-start"
    | "center"
    | "flex-end"
    | "space-between"
    | "space-around";
  alignItems?: "stretch" | "flex-start" | "center" | "flex-end";
  gap?: string;
  gridTemplateColumns?: string;
  paddingTop?: string;
  paddingRight?: string;
  paddingBottom?: string;
  paddingLeft?: string;
  marginTop?: string;
  marginRight?: string;
  marginBottom?: string;
  marginLeft?: string;
  width?: string;
  maxWidth?: string;
  minHeight?: string;
  height?: string;
  position?: "static" | "relative" | "absolute";
  top?: string;
  right?: string;
  bottom?: string;
  left?: string;
  zIndex?: number;
  backgroundColor?: string;
  backgroundImage?: string;
  backgroundSize?: "cover" | "contain";
  backgroundPosition?: string;
  color?: string;
  fontFamily?: string;
  fontSize?: string;
  fontWeight?: string;
  lineHeight?: string;
  letterSpacing?: string;
  textAlign?: "left" | "center" | "right";
  borderRadius?: string;
  borderWidth?: string;
  borderColor?: string;
  borderStyle?: "solid" | "dashed" | "none";
  boxShadow?: string;
  opacity?: number;
  overflow?: "visible" | "hidden" | "auto";
}

export interface CanvasNode {
  id: string;
  type: NodeType;
  name: string;
  hidden?: boolean;
  props: Record<string, unknown>;
  style: NodeStyle;
  partStyles?: Record<string, Partial<NodeStyle>>;
  responsive?: {
    tablet?: Partial<NodeStyle>;
    mobile?: Partial<NodeStyle>;
  };
  children?: CanvasNode[];
}

export interface ThemeTokens {
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    surface: string;
    text: string;
    textMuted: string;
    border: string;
  };
  fonts: {
    heading: string;
    body: string;
    mono: string;
  };
  radius: string;
}

export interface StorefrontPage {
  id: string;
  slug: string;
  title: string;
  kind: PageKind;
  meta: {
    title: string;
    description?: string;
    ogImage?: string;
    keywords?: string[];
    noIndex?: boolean;
  };
  root: CanvasNode;
}

export interface StorefrontDesign {
  version: "2.0";
  storefrontId: string;
  storefrontName: string;
  theme: ThemeTokens;
  globals: {
    header: CanvasNode;
    footer: CanvasNode;
  };
  pages: StorefrontPage[];
}

export type ProductSortOrder =
  | "newest_first"
  | "oldest_first"
  | "price_low_high"
  | "price_high_low"
  | "name_a_z"
  | "name_z_a";

export const PRODUCT_SORT_ORDER_LABELS: Record<ProductSortOrder, string> = {
  newest_first: "Newest First",
  oldest_first: "Oldest First",
  price_low_high: "Price: Low to High",
  price_high_low: "Price: High to Low",
  name_a_z: "Name: A-Z",
  name_z_a: "Name: Z-A",
};

export interface StorefrontVariantLike {
  id: string;
  sku?: string | null;
  price?: number | null;
  stock_quantity: number;
  re_order_level?: number;
  attributes: Record<string, string>;
  main_image_url?: string | null;
  image_urls?: string[] | null;
}

export interface StorefrontProductLike {
  product_id: string;
  product_name: string;
  product_type: "simple" | "variable";
  product_description?: string | null;
  base_price?: number | null;
  sku?: string | null;
  main_image_url?: string | null;
  image_urls?: string[] | null;
  display_order: number;
  is_visible: boolean;
  variants?: StorefrontVariantLike[];
}

export interface StorefrontAdapter {
  mode: "studio" | "preview" | "storefront";
  getProductPath: (productId: string) => string;
  onNavigate: (path: string) => void;
  onAddToCart: (
    productId: string,
    variantId: string | null,
    quantity: number,
  ) => Promise<void> | void;
  cartCount?: number;
  isSignedIn?: boolean;
  onOpenCart?: () => void;
  onOpenAccount?: () => void;
  onSubscribe?: (input: {
    email: string;
    first_name?: string;
    last_name?: string;
  }) => Promise<void> | void;
  onTrackEvent?: (event: {
    event_type: string;
    product_id?: string;
    metadata?: Record<string, unknown>;
  }) => Promise<void> | void;
}

export type CanvasRegion = "header" | "page" | "footer";

export type DropPosition = "before" | "after" | "inside";

export interface StudioEditorBridge {
  activeRegion: CanvasRegion;
  breakpoint: Breakpoint;
  selectedNodeId: string | null;
  selectedPartKey?: string | null;
  hoveredNodeId: string | null;
  hoveredPartKey?: string | null;
  onSelectNode: (nodeId: string | null, region: CanvasRegion) => void;
  onSelectPart?: (
    nodeId: string,
    partKey: string | null,
    region: CanvasRegion,
  ) => void;
  onHoverNode: (nodeId: string | null) => void;
  onHoverPart?: (nodeId: string, partKey: string | null) => void;
  onCommitInlineText: (nodeId: string, region: CanvasRegion, nextText: string) => void;
  onDuplicateNode: (nodeId: string, region: CanvasRegion) => void;
  onDeleteNode: (nodeId: string, region: CanvasRegion) => void;
  onMoveNode: (
    nodeId: string,
    region: CanvasRegion,
    direction: "up" | "down",
  ) => void;
  onSelectParent: (nodeId: string, region: CanvasRegion) => void;
  onDropExistingNode: (
    sourceId: string,
    targetId: string,
    region: CanvasRegion,
    position: DropPosition,
  ) => void;
  onDropNewNode: (
    paletteKey: string,
    targetId: string,
    region: CanvasRegion,
    position: DropPosition,
  ) => void;
  onRequestAddSection?: () => void;
}

export function isV2Design(value: unknown): value is StorefrontDesign {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<StorefrontDesign>;
  return (
    v.version === "2.0" &&
    Boolean(v.theme) &&
    Boolean(v.globals?.header) &&
    Boolean(v.globals?.footer) &&
    Array.isArray(v.pages) &&
    v.pages.length > 0
  );
}

export const NODE_TYPE_LABELS: Record<NodeType, string> = {
  section: "Section",
  container: "Container",
  stack: "Stack",
  grid: "Grid",
  heading: "Heading",
  text: "Text",
  button: "Button",
  image: "Image",
  badge: "Badge",
  divider: "Divider",
  spacer: "Spacer",
  navbar: "Global Header",
  footer: "Global Footer",
  product_grid: "Product Grid",
  product_carousel: "Product Carousel",
  product_filters: "Filter & Sort Bar",
  product_gallery: "Product Gallery",
  product_buy_box: "Product Buy Box",
  product_tabs: "Product Tabs",
  related_products: "Related Products",
  newsletter: "Newsletter",
};
