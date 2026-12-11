export type PageType = "home" | "products" | "product_detail";

export const PAGE_TYPE_LABELS: Record<PageType, string> = {
  home: "Home",
  products: "Products",
  product_detail: "Product Detail",
};

export type SharedComponentType =
  | "announcement_bar"
  | "hero"
  | "banner"
  | "text"
  | "image_gallery"
  | "testimonials"
  | "newsletter"
  | "spacer";

export type HomeOnlyComponentType = "product_grid" | "product_carousel";

export type ProductsOnlyComponentType =
  | "products_header"
  | "products_filter_bar";

export type ProductDetailOnlyComponentType =
  | "product_images"
  | "product_info"
  | "product_tabs"
  | "related_products";

export type ComponentType =
  | SharedComponentType
  | HomeOnlyComponentType
  | ProductsOnlyComponentType
  | ProductDetailOnlyComponentType;

export const COMPONENT_TYPE_LABELS: Record<ComponentType, string> = {
  announcement_bar: "Announcement Bar",
  hero: "Hero",
  banner: "Banner",
  text: "Text",
  image_gallery: "Image Gallery",
  testimonials: "Testimonials",
  newsletter: "Newsletter",
  spacer: "Spacer",
  product_grid: "Product Grid",
  product_carousel: "Product Carousel",
  products_header: "Products Header",
  products_filter_bar: "Products Filter Bar",
  product_images: "Product Images",
  product_info: "Product Info",
  product_tabs: "Product Tabs",
  related_products: "Related Products",
};

export const ALLOWED_COMPONENTS_BY_PAGE: Record<PageType, ComponentType[]> = {
  home: [
    "announcement_bar",
    "hero",
    "banner",
    "text",
    "image_gallery",
    "testimonials",
    "newsletter",
    "spacer",
    "product_grid",
    "product_carousel",
  ],
  products: [
    "announcement_bar",
    "products_header",
    "products_filter_bar",
    "text",
    "banner",
    "newsletter",
    "spacer",
  ],
  product_detail: [
    "announcement_bar",
    "product_images",
    "product_info",
    "product_tabs",
    "related_products",
    "testimonials",
    "text",
    "spacer",
  ],
};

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

interface BaseComponent {
  id: string;
  type: ComponentType;
  order: number;
}

export interface AnnouncementBarComponent extends BaseComponent {
  type: "announcement_bar";
  data: {
    text: string;
    linkText?: string;
    linkUrl?: string;
    backgroundColor: string;
    textColor: string;
    dismissible: boolean;
  };
}

export interface HeroComponent extends BaseComponent {
  type: "hero";
  data: {
    title: string;
    subtitle?: string;
    backgroundImage?: string;
    backgroundColor?: string;
    height: "small" | "medium" | "large" | "full";
    textAlign: "left" | "center" | "right";
    textColor: string;
    overlay?: {
      enabled: boolean;
      color: string;
      opacity: number;
    };
    cta?: {
      enabled: boolean;
      text: string;
      url: string;
      style: "primary" | "secondary" | "outline";
    };
  };
}

export interface BannerComponent extends BaseComponent {
  type: "banner";
  data: {
    images: Array<{
      url: string;
      alt?: string;
      link?: string;
    }>;
    autoPlay: boolean;
    interval: number;
    height: "small" | "medium" | "large";
    showDots: boolean;
    showArrows: boolean;
  };
}

export interface TextComponent extends BaseComponent {
  type: "text";
  data: {
    content: string;
    maxWidth: "full" | "narrow" | "medium" | "wide";
    textAlign: "left" | "center" | "right";
    backgroundColor?: string;
    padding: "none" | "small" | "medium" | "large";
  };
}

export interface ImageGalleryComponent extends BaseComponent {
  type: "image_gallery";
  data: {
    images: Array<{
      url: string;
      alt?: string;
      caption?: string;
    }>;
    layout: "grid" | "masonry";
    columns: 2 | 3 | 4;
    gap: "small" | "medium" | "large";
  };
}

export interface TestimonialsComponent extends BaseComponent {
  type: "testimonials";
  data: {
    title: string;
    columns: 2 | 3;
    items: Array<{
      quote: string;
      author: string;
      role?: string;
      rating?: number;
    }>;
  };
}

export interface NewsletterComponent extends BaseComponent {
  type: "newsletter";
  data: {
    title: string;
    subtitle?: string;
    placeholder: string;
    buttonText: string;
    backgroundColor?: string;
  };
}

export interface SpacerComponent extends BaseComponent {
  type: "spacer";
  data: {
    height: "small" | "medium" | "large" | "xlarge";
  };
}

export interface ProductGridComponent extends BaseComponent {
  type: "product_grid";
  data: {
    title?: string;
    columns: 2 | 3 | 4 | 5 | 6;
    limit: number;
    sortOrder: ProductSortOrder;
    showPrice: boolean;
    showSku: boolean;
    showAddToCart: boolean;
    cardStyle: "minimal" | "bordered" | "shadow";
    spacing: "compact" | "normal" | "relaxed";
  };
}

export interface ProductCarouselComponent extends BaseComponent {
  type: "product_carousel";
  data: {
    title?: string;
    limit: number;
    sortOrder: ProductSortOrder;
    itemsPerView: 2 | 3 | 4 | 5;
    showPrice: boolean;
    showSku: boolean;
    autoPlay: boolean;
    interval: number;
  };
}

export interface ProductsHeaderComponent extends BaseComponent {
  type: "products_header";
  data: {
    title: string;
    subtitle?: string;
    defaultSortOrder: ProductSortOrder;
    showResultCount: boolean;
    showSortDropdown: boolean;
  };
}

export interface ProductsFilterBarComponent extends BaseComponent {
  type: "products_filter_bar";
  data: {
    showPriceFilter: boolean;
    showTypeFilter: boolean;
    filterPosition: "top" | "side";
    sticky: boolean;
  };
}

export interface ProductImagesComponent extends BaseComponent {
  type: "product_images";
  data: {
    layout: "stack" | "grid" | "carousel";
    mainImageAspect: "square" | "portrait" | "landscape";
    showThumbnails: boolean;
    thumbnailPosition: "bottom" | "left";
    zoomOnHover: boolean;
    showNavigation: boolean;
    showCounter: boolean;
    zoomOnClick: "click" | "double-click" | "none";
  };
}

export interface ProductInfoComponent extends BaseComponent {
  type: "product_info";
  data: {
    showSku: boolean;
    showStockStatus: boolean;
    showVariantSelector: boolean;
    variantSelectorStyle: "dropdown" | "buttons";
    showQuantitySelector: boolean;
    addToCartButtonText: string;
    showShareButtons: boolean;
    pricePosition: "below_name" | "above_cart";
  };
}

export interface ProductTabsComponent extends BaseComponent {
  type: "product_tabs";
  data: {
    tabs: Array<{
      id: string;
      label: string;
      content: string;
      enabled: boolean;
    }>;
    defaultTab: string;
    tabStyle: "underline" | "pills" | "boxed";
  };
}

export interface RelatedProductsComponent extends BaseComponent {
  type: "related_products";
  data: {
    title: string;
    limit: number;
    sortOrder: ProductSortOrder;
    columns: 2 | 3 | 4;
    cardStyle: "minimal" | "bordered" | "shadow";
  };
}

export type PageComponent =
  | AnnouncementBarComponent
  | HeroComponent
  | BannerComponent
  | TextComponent
  | ImageGalleryComponent
  | TestimonialsComponent
  | NewsletterComponent
  | SpacerComponent
  | ProductGridComponent
  | ProductCarouselComponent
  | ProductsHeaderComponent
  | ProductsFilterBarComponent
  | ProductImagesComponent
  | ProductInfoComponent
  | ProductTabsComponent
  | RelatedProductsComponent;

export interface ThemeConfig {
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    text: string;
    textSecondary: string;
  };
  fonts: {
    heading: string;
    body: string;
  };
  borderRadius: "none" | "small" | "medium" | "large";
}

export interface PageSpec {
  version: string;
  createdAt: string;
  updatedAt: string;
  meta: {
    title: string;
    description?: string;
  };
  theme: ThemeConfig;
  components: PageComponent[];
}

export interface StorefrontDesign {
  version: string;
  storefrontId: string;
  storefrontName: string;
  theme: ThemeConfig;
  pages: {
    home: Omit<PageSpec, "theme">;
    products: Omit<PageSpec, "theme">;
    product_detail: Omit<PageSpec, "theme">;
  };
}

export interface ComponentDefinition {
  type: ComponentType;
  label: string;
  icon: string;
  description: string;
  allowedPages: PageType[];
  defaultData: PageComponent["data"];
}

export interface DragItem {
  type: ComponentType;
  index?: number;
}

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
  mode: "preview" | "storefront";
  getProductPath: (productId: string) => string;
  onNavigate: (path: string) => void;
  onAddToCart: (
    productId: string,
    variantId: string | null,
    quantity: number,
  ) => Promise<void> | void;
}
