import {
  useState,
  useMemo,
  useEffect,
  useCallback,
  useRef,
  createContext,
  useContext,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  Package,
  SlidersHorizontal,
  ShoppingCart,
  ShoppingBag,
  User,
  Menu,
  ChevronLeft,
  ChevronRight,
  X,
  ZoomIn,
  Mail,
  ArrowUp,
  ArrowDown,
  Copy,
  Trash2,
  CornerLeftUp,
  GripVertical,
  Plus,
} from "lucide-react";
import {
  Button,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Slider,
  cn,
  toast,
} from "@oja/ui";
import { motion } from "motion/react";
import type {
  Breakpoint,
  CanvasNode,
  CanvasRegion,
  DropPosition,
  NodeStyle,
  ProductSortOrder,
  StorefrontAdapter,
  StorefrontDesign,
  StorefrontPage,
  StorefrontProductLike,
  StorefrontVariantLike,
  StudioEditorBridge,
  ThemeTokens,
} from "./types";
import { findNode, isContainerType, resolveNodeStyle } from "./tree";
import { findWidgetPart } from "./widgetParts";

// ============================================================================
// CONTEXTS
// ============================================================================

interface FilterState {
  search: string;
  priceRange: [number, number];
  productType: "all" | "simple" | "variable";
  sortOrder: ProductSortOrder;
}

interface FilterContextValue {
  filters: FilterState;
  updateFilters: (updates: Partial<FilterState>) => void;
  priceMin: number;
  priceMax: number;
}

const FilterContext = createContext<FilterContextValue | null>(null);

function useFilters() {
  const ctx = useContext(FilterContext);
  if (!ctx) throw new Error("useFilters must be used inside StorefrontRenderer");
  return ctx;
}

interface ProductDetailContextValue {
  selectedVariantId: string | null;
  setSelectedVariantId: (id: string | null) => void;
  product?: StorefrontProductLike;
}

const ProductDetailContext = createContext<ProductDetailContextValue | null>(
  null,
);

function useProductDetail() {
  const ctx = useContext(ProductDetailContext);
  if (!ctx)
    throw new Error("useProductDetail must be used inside StorefrontRenderer");
  return ctx;
}

interface DropIndicatorState {
  targetId: string;
  region: CanvasRegion;
  position: DropPosition;
}

interface RuntimeContextValue {
  design: StorefrontDesign;
  theme: ThemeTokens;
  breakpoint: Breakpoint;
  adapter: StorefrontAdapter;
  products: StorefrontProductLike[];
  currentProduct?: StorefrontProductLike;
  editor?: StudioEditorBridge;
  dropIndicator: DropIndicatorState | null;
  setDropIndicator: (next: DropIndicatorState | null) => void;
}

const RuntimeContext = createContext<RuntimeContextValue | null>(null);

function useRuntime() {
  const ctx = useContext(RuntimeContext);
  if (!ctx) throw new Error("useRuntime must be used inside StorefrontRenderer");
  return ctx;
}

function useLiveBreakpoint(forced?: Breakpoint): Breakpoint {
  const getBp = (): Breakpoint => {
    if (forced) return forced;
    if (typeof window === "undefined") return "desktop";
    if (window.innerWidth <= 640) return "mobile";
    if (window.innerWidth <= 1024) return "tablet";
    return "desktop";
  };

  const [bp, setBp] = useState<Breakpoint>(getBp);

  useEffect(() => {
    if (forced) {
      setBp(forced);
      return;
    }
    const onResize = () => setBp(getBp());
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forced]);

  return forced ?? bp;
}

// ============================================================================
// MAIN RENDERER
// ============================================================================

export interface StorefrontRendererProps {
  design: StorefrontDesign;
  page: StorefrontPage;
  adapter: StorefrontAdapter;
  storefrontProducts?: StorefrontProductLike[];
  currentProduct?: StorefrontProductLike;
  forcedBreakpoint?: Breakpoint;
  editor?: StudioEditorBridge;
  productSelector?: ReactNode;
  afterContent?: ReactNode;
}

export function StorefrontRenderer({
  design,
  page,
  adapter,
  storefrontProducts = [],
  currentProduct,
  forcedBreakpoint,
  editor,
  productSelector,
  afterContent,
}: StorefrontRendererProps) {
  const breakpoint = useLiveBreakpoint(editor?.breakpoint ?? forcedBreakpoint);

  const { priceMin, priceMax } = useMemo(() => {
    const prices = storefrontProducts
      .filter((p) => p.is_visible)
      .map((p) => {
        if (p.product_type === "simple") return p.base_price ?? 0;
        const vp = p.variants?.map((v) => v.price ?? 0) ?? [];
        return vp.length > 0 ? Math.min(...vp) : 0;
      })
      .filter((n) => n > 0);
    if (prices.length === 0) return { priceMin: 0, priceMax: 150000 };
    return { priceMin: 0, priceMax: Math.max(...prices) };
  }, [storefrontProducts]);

  const [filters, setFilters] = useState<FilterState>({
    search: "",
    priceRange: [priceMin, priceMax],
    productType: "all",
    sortOrder: "newest_first",
  });

  useEffect(() => {
    setFilters((prev) => ({
      ...prev,
      priceRange: [
        Math.max(prev.priceRange[0], priceMin),
        Math.min(prev.priceRange[1], priceMax) || priceMax,
      ],
    }));
  }, [priceMin, priceMax]);

  const updateFilters = useCallback((updates: Partial<FilterState>) => {
    setFilters((prev) => ({ ...prev, ...updates }));
  }, []);

  const filteredProducts = useMemo(() => {
    let list = storefrontProducts.filter((p) => p.is_visible);

    if (filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.product_name.toLowerCase().includes(q) ||
          (p.sku ?? "").toLowerCase().includes(q),
      );
    }

    const [min, max] = filters.priceRange;
    list = list.filter((p) => {
      const price =
        p.product_type === "simple"
          ? (p.base_price ?? 0)
          : Math.min(...(p.variants?.map((v) => v.price ?? 0) ?? [Infinity]));
      return price >= min && price <= max;
    });

    if (filters.productType !== "all") {
      list = list.filter((p) => p.product_type === filters.productType);
    }

    switch (filters.sortOrder) {
      case "newest_first":
        list.sort((a, b) => (b.display_order ?? 0) - (a.display_order ?? 0));
        break;
      case "oldest_first":
        list.sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0));
        break;
      case "price_low_high":
        list.sort((a, b) => minProductPrice(a) - minProductPrice(b));
        break;
      case "price_high_low":
        list.sort((a, b) => maxProductPrice(b) - maxProductPrice(a));
        break;
      case "name_a_z":
        list.sort((a, b) => a.product_name.localeCompare(b.product_name));
        break;
      case "name_z_a":
        list.sort((a, b) => b.product_name.localeCompare(a.product_name));
        break;
    }

    return list;
  }, [storefrontProducts, filters]);

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    null,
  );

  useEffect(() => {
    if (
      currentProduct?.product_type === "variable" &&
      currentProduct.variants?.length
    ) {
      const inStockFirst =
        currentProduct.variants.find((v) => (v.stock_quantity ?? 0) > 0) ??
        currentProduct.variants[0];
      setSelectedVariantId(inStockFirst.id);
    } else {
      setSelectedVariantId(null);
    }
  }, [currentProduct]);

  const productDetailValue = useMemo(
    () => ({
      selectedVariantId,
      setSelectedVariantId,
      product: currentProduct,
    }),
    [selectedVariantId, currentProduct],
  );

  const [dropIndicator, setDropIndicator] =
    useState<DropIndicatorState | null>(null);
  const canvasRootRef = useRef<HTMLDivElement | null>(null);

  const runtimeValue = useMemo<RuntimeContextValue>(
    () => ({
      design,
      theme: design.theme,
      breakpoint,
      adapter,
      products: filteredProducts,
      currentProduct,
      editor,
      dropIndicator,
      setDropIndicator,
    }),
    [
      design,
      breakpoint,
      adapter,
      filteredProducts,
      currentProduct,
      editor,
      dropIndicator,
    ],
  );

  return (
    <RuntimeContext.Provider value={runtimeValue}>
      <FilterContext.Provider
        value={{ filters, updateFilters, priceMin, priceMax }}
      >
        <ProductDetailContext.Provider value={productDetailValue}>
          <div
            ref={canvasRootRef}
            onClick={() => {
              if (editor) editor.onSelectNode(null, editor.activeRegion);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                setDropIndicator(null);
              }
            }}
            className="min-h-full w-full flex flex-col overflow-x-hidden"
            style={{
              fontFamily: design.theme.fonts.body,
              color: design.theme.colors.text,
              backgroundColor: design.theme.colors.background,
            }}
          >
            {productSelector && (
              <div className="px-4 py-2 bg-zinc-900 text-zinc-100 text-xs flex flex-wrap items-center justify-center gap-3 border-b border-zinc-800">
                {productSelector}
              </div>
            )}

            {/* Global Header */}
            {design.globals?.header && (
              <NodeRenderer
                node={design.globals.header}
                region="header"
                isRoot
              />
            )}

            {/* Page Tree */}
            <main className="flex-1 flex flex-col">
              <NodeRenderer node={page.root} region="page" isRoot />
              {editor?.onRequestAddSection && (
                <div className="px-6 py-8 flex justify-center">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      editor.onRequestAddSection?.();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-zinc-300 bg-zinc-50/80 px-4 py-2 text-xs font-medium text-zinc-600 transition-colors hover:border-blue-500 hover:bg-blue-50/40 hover:text-blue-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Section
                  </button>
                </div>
              )}
              {afterContent}
            </main>

            {/* Global Footer */}
            {design.globals?.footer && (
              <NodeRenderer
                node={design.globals.footer}
                region="footer"
                isRoot
              />
            )}
          </div>

          {editor && (
            <StudioOverlayPortal
              canvasRootRef={canvasRootRef}
              design={design}
              page={page}
              editor={editor}
              dropIndicator={dropIndicator}
            />
          )}
        </ProductDetailContext.Provider>
      </FilterContext.Provider>
    </RuntimeContext.Provider>
  );
}

function minProductPrice(p: StorefrontProductLike): number {
  if (p.product_type === "simple") return p.base_price ?? 0;
  return Math.min(...(p.variants?.map((v) => v.price ?? 0) ?? [0]));
}

function maxProductPrice(p: StorefrontProductLike): number {
  if (p.product_type === "simple") return p.base_price ?? 0;
  return Math.max(...(p.variants?.map((v) => v.price ?? 0) ?? [0]));
}

// ============================================================================
// STYLE RESOLUTION
// ============================================================================

function toCssStyle(s: NodeStyle): CSSProperties {
  const css: CSSProperties = {};
  if (s.display) css.display = s.display;
  if (s.flexDirection) css.flexDirection = s.flexDirection;
  if (s.flexWrap) css.flexWrap = s.flexWrap;
  if (s.justifyContent) css.justifyContent = s.justifyContent;
  if (s.alignItems) css.alignItems = s.alignItems;
  if (s.gap) css.gap = s.gap;
  if (s.gridTemplateColumns) css.gridTemplateColumns = s.gridTemplateColumns;
  if (s.paddingTop) css.paddingTop = s.paddingTop;
  if (s.paddingRight) css.paddingRight = s.paddingRight;
  if (s.paddingBottom) css.paddingBottom = s.paddingBottom;
  if (s.paddingLeft) css.paddingLeft = s.paddingLeft;
  if (s.marginTop) css.marginTop = s.marginTop;
  if (s.marginRight) css.marginRight = s.marginRight;
  if (s.marginBottom) css.marginBottom = s.marginBottom;
  if (s.marginLeft) css.marginLeft = s.marginLeft;
  if (s.width) css.width = s.width;
  if (s.maxWidth) css.maxWidth = s.maxWidth;
  if (s.minHeight) css.minHeight = s.minHeight;
  if (s.height) css.height = s.height;
  if (s.position) css.position = s.position;
  if (s.top) css.top = s.top;
  if (s.right) css.right = s.right;
  if (s.bottom) css.bottom = s.bottom;
  if (s.left) css.left = s.left;
  if (s.zIndex !== undefined) css.zIndex = s.zIndex;
  if (s.backgroundColor) css.backgroundColor = s.backgroundColor;
  if (s.backgroundImage) {
    css.backgroundImage = `url(${s.backgroundImage})`;
    css.backgroundSize = s.backgroundSize ?? "cover";
    css.backgroundPosition = s.backgroundPosition ?? "center";
  }
  if (s.color) css.color = s.color;
  if (s.fontFamily) css.fontFamily = s.fontFamily;
  if (s.fontSize) css.fontSize = s.fontSize;
  if (s.fontWeight) css.fontWeight = s.fontWeight;
  if (s.lineHeight) css.lineHeight = s.lineHeight;
  if (s.letterSpacing) css.letterSpacing = s.letterSpacing;
  if (s.textAlign) css.textAlign = s.textAlign;
  if (s.borderRadius) css.borderRadius = s.borderRadius;
  if (s.borderWidth) {
    css.borderWidth = s.borderWidth;
    css.borderStyle = s.borderStyle ?? "solid";
  }
  if (s.borderColor) css.borderColor = s.borderColor;
  if (s.boxShadow) css.boxShadow = s.boxShadow;
  if (s.opacity !== undefined) css.opacity = s.opacity;
  if (s.overflow) css.overflow = s.overflow;
  return css;
}

// ============================================================================
// STUDIO PORTAL OVERLAYS (ALWAYS ON TOP) + RECURSIVE NODE RENDERER
// ============================================================================

interface BoxRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function resolvePartCss(
  node: CanvasNode,
  partKey: string,
  defaults?: CSSProperties,
): CSSProperties {
  const partStyle = node.partStyles?.[partKey];
  if (!partStyle) return defaults ?? {};
  return {
    ...(defaults ?? {}),
    ...toCssStyle(partStyle as NodeStyle),
  };
}

function partStudioAttrs(
  node: CanvasNode,
  region: CanvasRegion,
  partKey: string,
  partLabel: string,
  editor?: StudioEditorBridge,
) {
  if (!editor) return {};
  return {
    "data-studio-node-id": node.id,
    "data-studio-region": region,
    "data-studio-part-key": partKey,
    "data-studio-part-name": partLabel,
    onClick: (e: React.MouseEvent) => {
      e.stopPropagation();
      if (editor.onSelectPart) {
        editor.onSelectPart(node.id, partKey, region);
      } else {
        editor.onSelectNode(node.id, region);
      }
    },
    onMouseEnter: (e: React.MouseEvent) => {
      e.stopPropagation();
      if (editor.onHoverPart) {
        editor.onHoverPart(node.id, partKey);
      } else {
        editor.onHoverNode(node.id);
      }
    },
    onMouseLeave: (e: React.MouseEvent) => {
      e.stopPropagation();
      if (editor.hoveredNodeId === node.id && editor.hoveredPartKey === partKey) {
        editor.onHoverPart?.(node.id, null);
      }
    },
  };
}

function measureStudioPartRect(
  rootEl: HTMLElement | null,
  nodeId: string | null | undefined,
  partKey: string | null | undefined,
  region: CanvasRegion,
): BoxRect | null {
  if (!rootEl || !nodeId || !partKey) return null;
  const escapedId = nodeId.replace(/"/g, '\\"');
  const escapedPart = partKey.replace(/"/g, '\\"');
  const el = rootEl.querySelector<HTMLElement>(
    `[data-studio-node-id="${escapedId}"][data-studio-part-key="${escapedPart}"][data-studio-region="${region}"]`,
  );
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null;
  return { top: r.top, left: r.left, width: r.width, height: r.height };
}

function measureStudioNodeRect(
  rootEl: HTMLElement | null,
  nodeId: string | null | undefined,
  region: CanvasRegion,
): BoxRect | null {
  if (!rootEl || !nodeId) return null;
  const escapedId = nodeId.replace(/"/g, '\\"');
  const el = rootEl.querySelector<HTMLElement>(
    `[data-studio-node-id="${escapedId}"][data-studio-region="${region}"]`,
  );
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null;
  return { top: r.top, left: r.left, width: r.width, height: r.height };
}

function StudioOverlayPortal({
  canvasRootRef,
  design,
  page,
  editor,
  dropIndicator,
}: {
  canvasRootRef: React.RefObject<HTMLDivElement | null>;
  design: StorefrontDesign;
  page: StorefrontPage;
  editor: StudioEditorBridge;
  dropIndicator: DropIndicatorState | null;
}) {
  const [rects, setRects] = useState<{
    selected: BoxRect | null;
    hovered: BoxRect | null;
    drop: BoxRect | null;
  }>({ selected: null, hovered: null, drop: null });

  const syncRects = useCallback(() => {
    const rootEl = canvasRootRef.current;
    const hoveredPartRect =
      editor.hoveredNodeId && editor.hoveredPartKey
        ? measureStudioPartRect(
            rootEl,
            editor.hoveredNodeId,
            editor.hoveredPartKey,
            editor.activeRegion,
          )
        : null;
    const hoveredEl =
      editor.hoveredNodeId && rootEl
        ? rootEl.querySelector<HTMLElement>(
            `[data-studio-node-id="${editor.hoveredNodeId.replace(/"/g, '\\"')}"]`,
          )
        : null;
    const hRect = hoveredEl ? hoveredEl.getBoundingClientRect() : null;
    const selectedPartRect =
      editor.selectedNodeId && editor.selectedPartKey
        ? measureStudioPartRect(
            rootEl,
            editor.selectedNodeId,
            editor.selectedPartKey,
            editor.activeRegion,
          )
        : null;
    setRects({
      selected:
        selectedPartRect ??
        measureStudioNodeRect(
          rootEl,
          editor.selectedNodeId,
          editor.activeRegion,
        ),
      hovered:
        hoveredPartRect ??
        (hRect && (hRect.width > 0 || hRect.height > 0)
          ? {
              top: hRect.top,
              left: hRect.left,
              width: hRect.width,
              height: hRect.height,
            }
          : null),
      drop: dropIndicator
        ? measureStudioNodeRect(
            rootEl,
            dropIndicator.targetId,
            dropIndicator.region,
          )
        : null,
    });
  }, [
    canvasRootRef,
    editor.selectedNodeId,
    editor.selectedPartKey,
    editor.activeRegion,
    editor.hoveredNodeId,
    editor.hoveredPartKey,
    dropIndicator,
  ]);

  useEffect(() => {
    const raf = requestAnimationFrame(syncRects);
    const rootEl = canvasRootRef.current;

    const ro = rootEl ? new ResizeObserver(syncRects) : null;
    if (rootEl && ro) ro.observe(rootEl);

    const mo = rootEl ? new MutationObserver(syncRects) : null;
    if (rootEl && mo) {
      mo.observe(rootEl, { childList: true, subtree: true, attributes: true });
    }

    window.addEventListener("scroll", syncRects, true);
    window.addEventListener("resize", syncRects);

    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      mo?.disconnect();
      window.removeEventListener("scroll", syncRects, true);
      window.removeEventListener("resize", syncRects);
    };
  }, [syncRects, canvasRootRef, design, page]);

  if (typeof document === "undefined") return null;

  const regionRoot =
    editor.activeRegion === "header"
      ? design.globals.header
      : editor.activeRegion === "footer"
        ? design.globals.footer
        : page.root;
  const selectedNode = editor.selectedNodeId
    ? findNode(regionRoot, editor.selectedNodeId)
    : null;
  const isSelectedRoot = Boolean(
    selectedNode && selectedNode.id === regionRoot.id,
  );

  const selectedPartSpec =
    selectedNode && editor.selectedPartKey
      ? findWidgetPart(selectedNode.type, editor.selectedPartKey)
      : undefined;
  const isPartSelected = Boolean(selectedNode && selectedPartSpec);

  const hoveredEl =
    editor.hoveredNodeId && canvasRootRef.current
      ? editor.hoveredPartKey
        ? canvasRootRef.current.querySelector<HTMLElement>(
            `[data-studio-node-id="${editor.hoveredNodeId.replace(/"/g, '\\"')}"][data-studio-part-key="${editor.hoveredPartKey.replace(/"/g, '\\"')}"]`,
          )
        : canvasRootRef.current.querySelector<HTMLElement>(
            `[data-studio-node-id="${editor.hoveredNodeId.replace(/"/g, '\\"')}"]`,
          )
      : null;
  const hoveredName =
    hoveredEl?.getAttribute("data-studio-part-name") ??
    hoveredEl?.getAttribute("data-studio-name") ??
    "";

  const isHoverSameAsSelection =
    editor.hoveredNodeId === editor.selectedNodeId &&
    (editor.hoveredPartKey ?? null) === (editor.selectedPartKey ?? null);

  const toolbarTop = rects.selected
    ? rects.selected.top >= 42
      ? rects.selected.top - 28
      : Math.min(
          window.innerHeight - 36,
          Math.max(4, rects.selected.top + rects.selected.height + 4),
        )
    : 0;
  const toolbarLeft = rects.selected
    ? Math.max(8, Math.min(rects.selected.left, window.innerWidth - 260))
    : 0;

  return createPortal(
    <div className="fixed inset-0 pointer-events-none z-[9999]">
      {/* Hover outline & label */}
      {!dropIndicator &&
        rects.hovered &&
        editor.hoveredNodeId &&
        !isHoverSameAsSelection && (
          <div
            style={{
              top: rects.hovered.top,
              left: rects.hovered.left,
              width: rects.hovered.width,
              height: rects.hovered.height,
            }}
            className="fixed border border-dashed border-blue-400"
          >
            {hoveredName && (
              <span
                style={{
                  top: rects.hovered.top >= 24 ? -20 : 2,
                }}
                className="absolute left-0 rounded bg-blue-500 px-1.5 py-0.5 text-[10px] font-medium text-white shadow whitespace-nowrap"
              >
                {hoveredName}
              </span>
            )}
          </div>
        )}

      {/* Drop target indicator */}
      {dropIndicator && rects.drop && (
        <>
          {dropIndicator.position === "inside" ? (
            <div
              style={{
                top: rects.drop.top,
                left: rects.drop.left,
                width: rects.drop.width,
                height: rects.drop.height,
              }}
              className="fixed border-2 border-blue-500 bg-blue-500/10 rounded-xs"
            />
          ) : (
            <div
              style={{
                top:
                  dropIndicator.position === "before"
                    ? rects.drop.top - 1
                    : rects.drop.top + rects.drop.height - 1,
                left: rects.drop.left,
                width: rects.drop.width,
              }}
              className="fixed h-0.5 bg-blue-600 shadow-[0_0_0_2px_rgba(37,99,235,0.2)]"
            />
          )}
        </>
      )}

      {/* Selected outline & always-on-top interactive toolbar */}
      {rects.selected && selectedNode && (
        <>
          <div
            style={{
              top: rects.selected.top,
              left: rects.selected.left,
              width: rects.selected.width,
              height: rects.selected.height,
            }}
            className="fixed border-2 border-blue-600"
          />
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ top: toolbarTop, left: toolbarLeft }}
            className="fixed pointer-events-auto flex items-center gap-0.5 rounded bg-blue-600 px-1.5 py-0.5 text-[11px] font-medium text-white shadow-lg whitespace-nowrap"
          >
            <GripVertical className="h-3 w-3 opacity-75" />
            <span className="px-1 font-semibold max-w-[180px] truncate">
              {isPartSelected
                ? `${selectedNode.name} › ${selectedPartSpec!.label}`
                : selectedNode.name}
            </span>
            {isPartSelected ? (
              <button
                type="button"
                onClick={() =>
                  editor.onSelectPart?.(
                    selectedNode.id,
                    null,
                    editor.activeRegion,
                  )
                }
                title="Select parent widget"
                className="rounded p-0.5 hover:bg-blue-500"
              >
                <CornerLeftUp className="h-3 w-3" />
              </button>
            ) : !isSelectedRoot ? (
              <>
                <button
                  type="button"
                  onClick={() =>
                    editor.onSelectParent(selectedNode.id, editor.activeRegion)
                  }
                  title="Select parent"
                  className="rounded p-0.5 hover:bg-blue-500"
                >
                  <CornerLeftUp className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    editor.onMoveNode(selectedNode.id, editor.activeRegion, "up")
                  }
                  title="Move up"
                  className="rounded p-0.5 hover:bg-blue-500"
                >
                  <ArrowUp className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    editor.onMoveNode(
                      selectedNode.id,
                      editor.activeRegion,
                      "down",
                    )
                  }
                  title="Move down"
                  className="rounded p-0.5 hover:bg-blue-500"
                >
                  <ArrowDown className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    editor.onDuplicateNode(selectedNode.id, editor.activeRegion)
                  }
                  title="Duplicate"
                  className="rounded p-0.5 hover:bg-blue-500"
                >
                  <Copy className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    editor.onDeleteNode(selectedNode.id, editor.activeRegion)
                  }
                  title="Delete"
                  className="rounded p-0.5 hover:bg-red-500"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </>
            ) : null}
          </div>
        </>
      )}
    </div>,
    document.body,
  );
}

function applyMobileStyleFallbacks(
  node: CanvasNode,
  resolved: NodeStyle,
  breakpoint: Breakpoint,
): NodeStyle {
  if (breakpoint !== "mobile") return resolved;
  const mobileOverride = node.responsive?.mobile;
  const next: NodeStyle = { ...resolved };

  const clampPx = (val: string | undefined, maxPx: number): string | undefined => {
    if (!val || !val.endsWith("px")) return val;
    const n = parseFloat(val);
    if (Number.isNaN(n) || n <= maxPx) return val;
    return `${maxPx}px`;
  };

  if (node.type === "grid" && !mobileOverride?.gridTemplateColumns) {
    next.gridTemplateColumns = "1fr";
    if (!mobileOverride?.gap) next.gap = clampPx(next.gap, 16) ?? "16px";
  }

  if (node.type === "heading" && !mobileOverride?.fontSize) {
    if (next.fontSize?.endsWith("px")) {
      const px = parseFloat(next.fontSize);
      if (!Number.isNaN(px) && px > 34) {
        next.fontSize = `${Math.min(Math.round(px * 0.62), 34)}px`;
        next.lineHeight = next.lineHeight ?? "1.15";
      }
    }
  }

  if (node.type === "section") {
    if (!mobileOverride?.paddingLeft) {
      next.paddingLeft = clampPx(next.paddingLeft, 16);
    }
    if (!mobileOverride?.paddingRight) {
      next.paddingRight = clampPx(next.paddingRight, 16);
    }
    if (!mobileOverride?.paddingTop) {
      next.paddingTop = clampPx(next.paddingTop, 48);
    }
    if (!mobileOverride?.paddingBottom) {
      next.paddingBottom = clampPx(next.paddingBottom, 48);
    }
  }

  if (
    node.type === "stack" &&
    next.flexDirection === "row" &&
    !mobileOverride?.flexWrap &&
    !next.flexWrap
  ) {
    next.flexWrap = "wrap";
  }

  return next;
}

function NodeRenderer({
  node,
  region,
  isRoot = false,
}: {
  node: CanvasNode;
  region: CanvasRegion;
  isRoot?: boolean;
}) {
  const { breakpoint, editor, adapter, theme, setDropIndicator } =
    useRuntime();
  const [inlineEditing, setInlineEditing] = useState(false);

  if (node.hidden) return null;

  const resolved = applyMobileStyleFallbacks(
    node,
    resolveNodeStyle(node, breakpoint),
    breakpoint,
  );
  const cssStyle = toCssStyle(resolved);

  const isInlineEditable =
    Boolean(editor) &&
    (node.type === "heading" ||
      node.type === "text" ||
      node.type === "button" ||
      node.type === "badge");

  const computeDropPos = (e: React.DragEvent): DropPosition => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relY = rect.height > 0 ? (e.clientY - rect.top) / rect.height : 0.5;
    if (isContainerType(node.type)) {
      if (relY < 0.25) return "before";
      if (relY > 0.75) return "after";
      return "inside";
    }
    return relY < 0.5 ? "before" : "after";
  };

  const studioAttrs = editor
    ? {
        "data-studio-node-id": node.id,
        "data-studio-region": region,
        "data-studio-name": node.name,
        draggable: !isRoot && !inlineEditing,
        onClick: (e: React.MouseEvent) => {
          e.stopPropagation();
          editor.onSelectNode(node.id, region);
        },
        onDoubleClick: (e: React.MouseEvent) => {
          if (!isInlineEditable) return;
          e.stopPropagation();
          setInlineEditing(true);
        },
        onMouseEnter: (e: React.MouseEvent) => {
          e.stopPropagation();
          editor.onHoverNode(node.id);
        },
        onMouseLeave: (e: React.MouseEvent) => {
          e.stopPropagation();
          if (editor.hoveredNodeId === node.id) editor.onHoverNode(null);
        },
        onDragStart: (e: React.DragEvent) => {
          if (isRoot || inlineEditing) return;
          e.stopPropagation();
          e.dataTransfer.setData("application/x-oja-node-id", node.id);
          e.dataTransfer.setData("application/x-oja-node-region", region);
          e.dataTransfer.effectAllowed = "move";
        },
        onDragOver: (e: React.DragEvent) => {
          e.preventDefault();
          e.stopPropagation();
          e.dataTransfer.dropEffect = e.dataTransfer.types.includes(
            "application/x-oja-palette-key",
          )
            ? "copy"
            : "move";
          setDropIndicator({
            targetId: node.id,
            region,
            position: computeDropPos(e),
          });
        },
        onDrop: (e: React.DragEvent) => {
          e.preventDefault();
          e.stopPropagation();
          const pos = computeDropPos(e);
          setDropIndicator(null);

          const paletteKey = e.dataTransfer.getData(
            "application/x-oja-palette-key",
          );
          if (paletteKey) {
            editor.onDropNewNode(paletteKey, node.id, region, pos);
            return;
          }

          const sourceId = e.dataTransfer.getData("application/x-oja-node-id");
          const sourceRegion = e.dataTransfer.getData(
            "application/x-oja-node-region",
          ) as CanvasRegion;
          if (sourceId && sourceRegion === region) {
            editor.onDropExistingNode(sourceId, node.id, region, pos);
          }
        },
        onDragEnd: () => {
          setDropIndicator(null);
        },
      }
    : {};

  const isNodeSelected = Boolean(
    editor && editor.selectedNodeId === node.id && editor.activeRegion === region,
  );
  const studioClass = editor
    ? isNodeSelected && !isRoot
      ? "cursor-grab active:cursor-grabbing"
      : "cursor-pointer"
    : "";

  const renderChildren = () =>
    node.children?.map((child) => (
      <NodeRenderer key={child.id} node={child} region={region} />
    ));

  // Container nodes
  if (
    node.type === "section" ||
    node.type === "container" ||
    node.type === "stack" ||
    node.type === "grid"
  ) {
    const Tag = node.type === "section" ? "section" : "div";
    const isEmptyStudioContainer =
      Boolean(editor) && !isRoot && (!node.children || node.children.length === 0);

    return (
      <Tag
        style={cssStyle}
        className={cn(
          "w-full",
          isEmptyStudioContainer &&
            "min-h-[64px] border border-dashed border-zinc-300/80 flex items-center justify-center",
          studioClass,
        )}
        {...studioAttrs}
      >
        {isEmptyStudioContainer ? (
          <span className="text-[11px] text-zinc-400 pointer-events-none">
            Empty {node.name} — drop or insert blocks here
          </span>
        ) : (
          renderChildren()
        )}
      </Tag>
    );
  }

  // Heading / Text / Badge with inline double-click editing
  if (node.type === "heading") {
    const level = (node.props.level as string) || "h2";
    const text = String(node.props.text ?? "");
    const HeadingTag =
      level === "h1" ? "h1" : level === "h3" ? "h3" : level === "h4" ? "h4" : "h2";
    return (
      <HeadingTag
        style={{ fontFamily: theme.fonts.heading, ...cssStyle }}
        className={cn(studioClass, inlineEditing && "outline-2 outline-amber-500")}
        contentEditable={inlineEditing}
        suppressContentEditableWarning
        onBlur={(e) => {
          if (!inlineEditing) return;
          setInlineEditing(false);
          editor?.onCommitInlineText(
            node.id,
            region,
            e.currentTarget.textContent ?? "",
          );
        }}
        onKeyDown={(e) => {
          if (!inlineEditing) return;
          if (e.key === "Enter") {
            e.preventDefault();
            e.currentTarget.blur();
          } else if (e.key === "Escape") {
            e.currentTarget.textContent = text;
            setInlineEditing(false);
          }
        }}
        {...studioAttrs}
      >
        {text}
      </HeadingTag>
    );
  }

  if (node.type === "text") {
    const text = String(node.props.text ?? "");
    return (
      <p
        style={cssStyle}
        className={cn(studioClass, inlineEditing && "outline-2 outline-amber-500")}
        contentEditable={inlineEditing}
        suppressContentEditableWarning
        onBlur={(e) => {
          if (!inlineEditing) return;
          setInlineEditing(false);
          editor?.onCommitInlineText(
            node.id,
            region,
            e.currentTarget.textContent ?? "",
          );
        }}
        onKeyDown={(e) => {
          if (!inlineEditing) return;
          if (e.key === "Escape") {
            e.currentTarget.textContent = text;
            setInlineEditing(false);
          }
        }}
        {...studioAttrs}
      >
        {text}
      </p>
    );
  }

  if (node.type === "badge") {
    const text = String(node.props.text ?? "");
    return (
      <span
        style={{ fontFamily: theme.fonts.mono, ...cssStyle }}
        className={cn(
          "inline-flex items-center",
          studioClass,
          inlineEditing && "outline-2 outline-amber-500",
        )}
        contentEditable={inlineEditing}
        suppressContentEditableWarning
        onBlur={(e) => {
          if (!inlineEditing) return;
          setInlineEditing(false);
          editor?.onCommitInlineText(
            node.id,
            region,
            e.currentTarget.textContent ?? "",
          );
        }}
        onKeyDown={(e) => {
          if (!inlineEditing) return;
          if (e.key === "Enter") {
            e.preventDefault();
            e.currentTarget.blur();
          } else if (e.key === "Escape") {
            e.currentTarget.textContent = text;
            setInlineEditing(false);
          }
        }}
        {...studioAttrs}
      >
        {text}
      </span>
    );
  }

  if (node.type === "button") {
    const label = String(node.props.label ?? "Button");
    const href = String(node.props.href ?? "/products");
    const variant = String(node.props.variant ?? "primary");
    const btnStyles: CSSProperties =
      variant === "outline"
        ? {
            backgroundColor: "transparent",
            color: theme.colors.text,
            border: `1px solid ${theme.colors.border}`,
          }
        : variant === "secondary"
          ? {
              backgroundColor: theme.colors.surface,
              color: theme.colors.text,
            }
          : {
              backgroundColor: theme.colors.primary,
              color: "#FFFFFF",
            };

    return (
      <button
        type="button"
        style={{
          borderRadius: theme.radius,
          ...btnStyles,
          ...cssStyle,
        }}
        className={cn(
          "inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold tracking-tight transition-all hover:opacity-90",
          studioClass,
        )}
        {...(editor
          ? {
              "data-studio-node-id": node.id,
              "data-studio-region": region,
              "data-studio-name": node.name,
              draggable: !isRoot && !inlineEditing,
              onMouseEnter: studioAttrs.onMouseEnter,
              onMouseLeave: studioAttrs.onMouseLeave,
              onDragStart: studioAttrs.onDragStart,
              onDragOver: studioAttrs.onDragOver,
              onDrop: studioAttrs.onDrop,
              onDragEnd: studioAttrs.onDragEnd,
            }
          : {})}
        onClick={(e) => {
          if (editor) {
            e.stopPropagation();
            editor.onSelectNode(node.id, region);
            return;
          }
          if (adapter.mode !== "studio" && href) {
            adapter.onNavigate(href);
          }
        }}
        onDoubleClick={(e) => {
          if (!editor) return;
          e.stopPropagation();
          setInlineEditing(true);
        }}
      >
        {inlineEditing ? (
          <span
            contentEditable
            suppressContentEditableWarning
            onBlur={(e) => {
              setInlineEditing(false);
              editor?.onCommitInlineText(
                node.id,
                region,
                e.currentTarget.textContent ?? "",
              );
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                e.currentTarget.blur();
              } else if (e.key === "Escape") {
                e.currentTarget.textContent = label;
                setInlineEditing(false);
              }
            }}
            className="outline-none"
          >
            {label}
          </span>
        ) : (
          label
        )}
      </button>
    );
  }

  if (node.type === "image") {
    const src = String(node.props.src ?? "");
    const alt = String(node.props.alt ?? "");
    return (
      <div
        style={{
          borderRadius: theme.radius,
          ...cssStyle,
        }}
        className={cn("overflow-hidden bg-zinc-100", studioClass)}
        {...studioAttrs}
      >
        {src ? (
          <img
            src={src}
            alt={alt}
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full min-h-[160px] items-center justify-center text-xs text-zinc-400">
            No image URL
          </div>
        )}
      </div>
    );
  }

  if (node.type === "divider") {
    return (
      <div className={cn("py-2 w-full", studioClass)} {...studioAttrs}>
        <hr
          style={{
            borderColor: resolved.borderColor ?? theme.colors.border,
            borderTopWidth: resolved.borderWidth ?? "1px",
          }}
        />
      </div>
    );
  }

  if (node.type === "spacer") {
    return (
      <div
        style={{ height: resolved.height ?? "40px", ...cssStyle }}
        className={cn(
          "w-full",
          editor && "border border-dashed border-zinc-200/70",
          studioClass,
        )}
        {...studioAttrs}
      />
    );
  }

  // Commerce & Global Widgets
  return (
    <div style={cssStyle} className={cn("w-full", studioClass)} {...studioAttrs}>
      <CommerceWidgetRenderer node={node} region={region} />
    </div>
  );
}

// ============================================================================
// COMMERCE WIDGETS
// ============================================================================

function CommerceWidgetRenderer({
  node,
  region,
}: {
  node: CanvasNode;
  region: CanvasRegion;
}) {
  switch (node.type) {
    case "navbar":
      return <NavbarWidget node={node} region={region} />;
    case "footer":
      return <FooterWidget node={node} region={region} />;
    case "product_grid":
      return <ProductGridWidget node={node} region={region} />;
    case "product_carousel":
      return <ProductCarouselWidget node={node} region={region} />;
    case "product_filters":
      return <ProductFiltersWidget node={node} region={region} />;
    case "product_gallery":
      return <ProductGalleryWidget node={node} region={region} />;
    case "product_buy_box":
      return <ProductBuyBoxWidget node={node} region={region} />;
    case "product_tabs":
      return <ProductTabsWidget node={node} region={region} />;
    case "related_products":
      return <RelatedProductsWidget node={node} region={region} />;
    case "newsletter":
      return <NewsletterWidget node={node} region={region} />;
    default:
      return null;
  }
}

function NavbarWidget({ node, region }: { node: CanvasNode; region: CanvasRegion }) {
  const { adapter, theme, design, breakpoint, editor } = useRuntime();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isMobile = breakpoint === "mobile";

  const brandName = String(node.props.brandName ?? design.storefrontName ?? "Store");
  const sticky = Boolean(node.props.sticky ?? true);
  const showCart = Boolean(node.props.showCart ?? true);
  const showAccount = Boolean(node.props.showAccount ?? true);
  const links = Array.isArray(node.props.links)
    ? (node.props.links as Array<{ label: string; href: string }>)
    : [];

  const go = (href: string) => {
    setMobileOpen(false);
    if (adapter.mode === "studio") return;
    adapter.onNavigate(href);
  };

  return (
    <header
      className={cn(
        "w-full border-b backdrop-blur-md",
        isMobile ? "px-4 py-2.5" : "px-6 py-3.5",
        sticky && adapter.mode !== "studio" && "sticky top-0 z-40",
      )}
      style={{
        borderColor: theme.colors.border,
      }}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => go("/")}
          className={cn(
            "font-bold tracking-tight truncate",
            isMobile ? "text-base" : "text-lg",
          )}
          style={resolvePartCss(node, "brand", { fontFamily: theme.fonts.heading })}
          {...partStudioAttrs(node, region, "brand", "Brand Wordmark", editor)}
        >
          {brandName}
        </button>

        {!isMobile && (
          <nav
            className="flex items-center gap-7"
            style={resolvePartCss(node, "links")}
            {...partStudioAttrs(node, region, "links", "Nav Links", editor)}
          >
            {links.map((link, idx) => (
              <button
                key={`${link.href}-${idx}`}
                type="button"
                onClick={() => {
                  if (adapter.mode === "studio") return;
                  go(link.href);
                }}
                className="text-sm font-medium opacity-75 hover:opacity-100 transition-opacity"
              >
                {link.label}
              </button>
            ))}
          </nav>
        )}

        <div
          className="flex items-center gap-1.5 shrink-0"
          style={resolvePartCss(node, "actions")}
          {...partStudioAttrs(node, region, "actions", "Account & Cart", editor)}
        >
          {showAccount && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Account"
              onClick={() => {
                if (adapter.mode !== "studio") adapter.onOpenAccount?.();
              }}
              className="h-9 w-9"
            >
              <User className="h-4 w-4" />
            </Button>
          )}
          {showCart && (
            <button
              type="button"
              aria-label="Open cart"
              onClick={() => {
                if (adapter.mode !== "studio") adapter.onOpenCart?.();
              }}
              className="relative inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1.5 transition-opacity hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1"
            >
              <ShoppingBag className="h-5 w-5" />
              <span
                style={{
                  backgroundColor: theme.colors.accent,
                  color: "#ffffff",
                }}
                className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 tabular-nums text-[10px] font-semibold leading-none"
              >
                {adapter.cartCount ?? 0}
              </span>
            </button>
          )}
          {isMobile && links.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Toggle menu"
              onClick={() => setMobileOpen((v) => !v)}
              className="h-9 w-9"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </Button>
          )}
        </div>
      </div>

      {isMobile && mobileOpen && (
        <div
          className="mt-2.5 border-t pt-2.5 flex flex-col gap-1"
          style={{ borderColor: theme.colors.border }}
        >
          {links.map((link, idx) => (
            <button
              key={`${link.href}-mob-${idx}`}
              type="button"
              onClick={() => go(link.href)}
              className="py-2 text-left text-sm font-medium active:opacity-70"
            >
              {link.label}
            </button>
          ))}
        </div>
      )}
    </header>
  );
}

function FooterWidget({ node, region }: { node: CanvasNode; region: CanvasRegion }) {
  const { adapter, theme, design, breakpoint, editor } = useRuntime();
  const isMobile = breakpoint === "mobile";
  const isTablet = breakpoint === "tablet";
  const brandName = String(node.props.brandName ?? design.storefrontName ?? "Store");
  const tagline = String(node.props.tagline ?? "");
  const copyright = String(node.props.copyright ?? "");
  const columns = Array.isArray(node.props.columns)
    ? (node.props.columns as Array<{
        title: string;
        links: Array<{ label: string; href: string }>;
      }>)
    : [];

  return (
    <footer
      className={cn("w-full border-t", isMobile ? "px-4 py-8" : "px-6 py-12")}
      style={{ borderColor: theme.colors.border }}
    >
      <div className="mx-auto max-w-7xl space-y-8">
        <div
          className={cn(
            "grid",
            isMobile
              ? "grid-cols-1 gap-6"
              : isTablet
                ? "grid-cols-2 gap-8"
                : "grid-cols-4 gap-8",
          )}
        >
          <div className={cn("space-y-2", !isMobile && !isTablet && "col-span-2")}>
            <div
              className="text-lg font-bold tracking-tight"
              style={resolvePartCss(node, "brand", { fontFamily: theme.fonts.heading })}
              {...partStudioAttrs(node, region, "brand", "Brand Heading", editor)}
            >
              {brandName}
            </div>
            {tagline && (
              <p
                className="text-sm max-w-sm"
                style={resolvePartCss(node, "tagline", { color: theme.colors.textMuted })}
                {...partStudioAttrs(node, region, "tagline", "Tagline", editor)}
              >
                {tagline}
              </p>
            )}
          </div>

          {columns.map((col, idx) => (
            <div key={idx} className="space-y-2.5">
              <div className="text-xs font-semibold uppercase tracking-wider opacity-70">
                {col.title}
              </div>
              <ul
                className="space-y-2 text-sm"
                style={resolvePartCss(node, "links")}
                {...partStudioAttrs(node, region, "links", "Footer Links", editor)}
              >
                {col.links.map((link, lIdx) => (
                  <li key={lIdx}>
                    <button
                      type="button"
                      onClick={() => {
                        if (adapter.mode !== "studio") {
                          adapter.onNavigate(link.href);
                        }
                      }}
                      className="opacity-75 hover:opacity-100 transition-opacity"
                    >
                      {link.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div
          className={cn(
            "border-t pt-5 flex items-center justify-between gap-2 text-xs",
            isMobile ? "flex-col text-center" : "flex-row",
          )}
          style={resolvePartCss(node, "copyright", {
            borderColor: theme.colors.border,
            color: theme.colors.textMuted,
          })}
          {...partStudioAttrs(node, region, "copyright", "Copyright Bar", editor)}
        >
          <span>{copyright}</span>
          <span>Powered by Ọjà</span>
        </div>
      </div>
    </footer>
  );
}

function ProductGridWidget({
  node,
  region,
}: {
  node: CanvasNode;
  region: CanvasRegion;
}) {
  const { products, breakpoint, theme } = useRuntime();
  const columns = Number(node.props.columns ?? 4);
  const limit = Number(node.props.limit ?? 8);
  const showPrice = node.props.showPrice !== false;
  const showVariantCount = node.props.showVariantCount !== false;
  const cardStyle = (node.props.cardStyle as "minimal" | "bordered" | "shadow") ?? "bordered";

  const [pageIdx, setPageIdx] = useState(1);
  const totalPages = Math.max(1, Math.ceil(products.length / limit));
  const visible = products.slice((pageIdx - 1) * limit, pageIdx * limit);

  const isMobile = breakpoint === "mobile";
  const effectiveCols =
    breakpoint === "mobile"
      ? Math.min(2, columns)
      : breakpoint === "tablet"
        ? Math.min(2, columns)
        : columns;

  if (visible.length === 0) {
    return (
      <div
        className="rounded-xl border border-dashed py-14 text-center"
        style={{ borderColor: theme.colors.border }}
      >
        <Package className="mx-auto mb-3 h-10 w-10 opacity-30" />
        <p className="text-sm font-medium opacity-70">
          No visible products match the current filters
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div
        className={cn("grid", isMobile ? "gap-3" : "gap-5")}
        style={{
          gridTemplateColumns: `repeat(${effectiveCols}, minmax(0, 1fr))`,
        }}
      >
        {visible.map((product, i) => (
          <motion.div
            key={product.product_id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.03, duration: 0.25 }}
          >
            <ProductCard
              node={node}
              region={region}
              product={product}
              showPrice={showPrice}
              showVariantCount={showVariantCount}
              cardStyle={cardStyle}
            />
          </motion.div>
        ))}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pageIdx === 1}
            onClick={() => setPageIdx((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-xs font-medium tabular-nums opacity-70">
            Page {pageIdx} of {totalPages}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pageIdx === totalPages}
            onClick={() => setPageIdx((p) => Math.min(totalPages, p + 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}

function ProductCarouselWidget({
  node,
  region,
}: {
  node: CanvasNode;
  region: CanvasRegion;
}) {
  const { products, breakpoint } = useRuntime();
  const limit = Number(node.props.limit ?? 8);
  const showPrice = node.props.showPrice !== false;
  const visible = products.slice(0, limit);
  const cardWidthClass =
    breakpoint === "mobile"
      ? "w-[76%]"
      : breakpoint === "tablet"
        ? "w-[44%]"
        : "w-[24%]";

  return (
    <div className="flex gap-3 overflow-x-auto pb-4 snap-x snap-mandatory">
      {visible.map((product) => (
        <div key={product.product_id} className={cn("shrink-0 snap-start", cardWidthClass)}>
          <ProductCard
            node={node}
            region={region}
            product={product}
            showPrice={showPrice}
            showVariantCount
            cardStyle="bordered"
          />
        </div>
      ))}
    </div>
  );
}

function ProductCard({
  node,
  region,
  product,
  showPrice,
  showVariantCount,
  cardStyle,
}: {
  node: CanvasNode;
  region: CanvasRegion;
  product: StorefrontProductLike;
  showPrice: boolean;
  showVariantCount: boolean;
  cardStyle: "minimal" | "bordered" | "shadow";
}) {
  const { adapter, theme, breakpoint, editor } = useRuntime();
  const isMobile = breakpoint === "mobile";
  const hasVariants =
    product.product_type === "variable" &&
    Boolean(product.variants && product.variants.length > 0);
  const firstVariant = hasVariants ? product.variants![0] : null;
  const prices =
    product.variants
      ?.map((v) => v.price)
      .filter((p): p is number => p != null) ?? [];
  const minP = prices.length > 0 ? Math.min(...prices) : null;
  const maxP = prices.length > 0 ? Math.max(...prices) : null;

  const imgUrl = hasVariants
    ? firstVariant?.main_image_url ||
      firstVariant?.image_urls?.[0] ||
      product.main_image_url
    : product.main_image_url;

  return (
    <div
      onClick={() => {
        if (adapter.mode === "studio" || adapter.mode === "preview") return;
        adapter.onNavigate(adapter.getProductPath(product.product_id));
      }}
      className={cn(
        "group flex flex-col overflow-hidden transition-all duration-200 bg-white",
        adapter.mode === "storefront" && "cursor-pointer hover:-translate-y-1",
        cardStyle === "bordered" && "border hover:shadow-sm",
        cardStyle === "shadow" && "border shadow-sm hover:shadow-md",
      )}
      style={resolvePartCss(node, "card", {
        borderRadius: theme.radius,
        borderColor: theme.colors.border,
      })}
      {...partStudioAttrs(node, region, "card", "Product Card", editor)}
    >
      <div
        className="relative aspect-square overflow-hidden"
        style={resolvePartCss(node, "image", {
          backgroundColor: theme.colors.surface,
        })}
        {...partStudioAttrs(node, region, "image", "Product Image", editor)}
      >
        {imgUrl ? (
          <img
            src={imgUrl}
            alt={product.product_name}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <Package className="h-12 w-12 opacity-20" />
          </div>
        )}
        {hasVariants && showVariantCount && (
          <span
            className="absolute bottom-2 left-2 rounded-full bg-white/90 backdrop-blur-xs px-2 py-0.5 text-[10px] font-medium text-zinc-900 shadow-xs"
            style={resolvePartCss(node, "badge")}
            {...partStudioAttrs(node, region, "badge", "Variant Badge", editor)}
          >
            {product.variants!.length} options
          </span>
        )}
      </div>

      <div
        className={cn(
          "flex flex-1 flex-col justify-between",
          isMobile ? "p-2.5" : "p-4",
        )}
      >
        <h3
          className={cn(
            "font-medium leading-snug line-clamp-2",
            isMobile ? "text-xs" : "text-sm",
          )}
          style={resolvePartCss(node, "title", { color: theme.colors.text })}
          {...partStudioAttrs(node, region, "title", "Product Title", editor)}
        >
          {product.product_name}
        </h3>
        {showPrice && (
          <p
            className={cn(
              "mt-1.5 font-semibold tabular-nums",
              isMobile ? "text-xs" : "text-sm",
            )}
            style={resolvePartCss(node, "price", { color: theme.colors.primary })}
            {...partStudioAttrs(node, region, "price", "Product Price", editor)}
          >
            {hasVariants && minP != null && maxP != null
              ? minP === maxP
                ? `₦${minP.toLocaleString()}`
                : `₦${minP.toLocaleString()} – ₦${maxP.toLocaleString()}`
              : `₦${(product.base_price ?? 0).toLocaleString()}`}
          </p>
        )}
      </div>
    </div>
  );
}

function ProductFiltersWidget({
  node,
  region,
}: {
  node: CanvasNode;
  region: CanvasRegion;
}) {
  const { filters, updateFilters, priceMin, priceMax } = useFilters();
  const { theme, breakpoint, editor } = useRuntime();
  const isMobile = breakpoint === "mobile";
  const showSearch = node.props.showSearch !== false;
  const showPriceFilter = node.props.showPriceFilter !== false;
  const showTypeFilter = node.props.showTypeFilter !== false;
  const showSort = node.props.showSort !== false;

  const isPriceFiltered =
    filters.priceRange[0] > priceMin || filters.priceRange[1] < priceMax;
  const priceStep = priceMax > 50000 ? 1000 : priceMax > 5000 ? 500 : 100;

  return (
    <div
      className={cn(
        "flex",
        isMobile
          ? "flex-col gap-3"
          : "flex-row flex-wrap items-center justify-between gap-3",
      )}
    >
      {showSearch && (
        <Input
          value={filters.search}
          onChange={(e) => updateFilters({ search: e.target.value })}
          placeholder="Search products or SKU..."
          className={cn("bg-white", isMobile ? "w-full" : "w-56")}
          style={resolvePartCss(node, "search")}
          {...partStudioAttrs(node, region, "search", "Search Input", editor)}
        />
      )}

      {showTypeFilter && (
        <div
          className={cn(
            "inline-flex rounded-lg border bg-white p-0.5",
            isMobile && "w-full",
          )}
          style={resolvePartCss(node, "typeToggle")}
          {...partStudioAttrs(
            node,
            region,
            "typeToggle",
            "Type Filter Tabs",
            editor,
          )}
        >
          {(["all", "simple", "variable"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => updateFilters({ productType: t })}
              className={cn(
                "rounded-md px-2.5 py-1.5 text-xs font-medium capitalize transition-colors",
                isMobile && "flex-1 text-center",
                filters.productType === t
                  ? "bg-zinc-900 text-white"
                  : "text-zinc-500 hover:text-zinc-900",
              )}
            >
              {t}
            </button>
          ))}
        </div>
      )}

      {showPriceFilter && (
        <div
          className={cn(
            "flex items-center gap-3",
            isMobile ? "w-full" : "flex-1 min-w-[200px] max-w-xs",
          )}
        >
          <span className="text-xs font-medium text-zinc-500 shrink-0">
            Price
          </span>
          <Slider
            className="flex-1 py-0"
            value={filters.priceRange}
            onValueChange={(v) =>
              updateFilters({ priceRange: v as [number, number] })
            }
            min={priceMin}
            max={priceMax}
            step={priceStep}
            minStepsBetweenThumbs={1}
            accentColor={theme.colors.primary}
            formatTooltip={(v) => `₦${v.toLocaleString()}`}
          />
          <button
            type="button"
            onClick={() => updateFilters({ priceRange: [priceMin, priceMax] })}
            title="Reset price filter"
            aria-label="Reset price filter"
            className={cn(
              "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-900",
              !isPriceFiltered && "invisible pointer-events-none",
            )}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {showSort && (
        <div
          className={isMobile ? "w-full" : "w-48"}
          style={resolvePartCss(node, "sort")}
          {...partStudioAttrs(node, region, "sort", "Sort Dropdown", editor)}
        >
          <Select
            value={filters.sortOrder}
            onValueChange={(value) =>
              updateFilters({ sortOrder: value as ProductSortOrder })
            }
          >
            <SelectTrigger className="bg-white w-full">
              <span className="flex items-center gap-2">
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                <SelectValue />
              </span>
            </SelectTrigger>
            <SelectContent className="bg-white">
              <SelectItem value="newest_first">Newest First</SelectItem>
              <SelectItem value="oldest_first">Oldest First</SelectItem>
              <SelectItem value="price_low_high">Price: Low to High</SelectItem>
              <SelectItem value="price_high_low">Price: High to Low</SelectItem>
              <SelectItem value="name_a_z">Name: A–Z</SelectItem>
              <SelectItem value="name_z_a">Name: Z–A</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}
    </div>
  );
}

function collectImages(
  main?: string | null,
  extras?: string[] | null,
): string[] {
  const out: string[] = [];
  if (main) out.push(main);
  for (const url of extras ?? []) {
    if (url && !out.includes(url)) out.push(url);
  }
  return out;
}

function ProductGalleryWidget({
  node,
  region,
}: {
  node: CanvasNode;
  region: CanvasRegion;
}) {
  const { product, selectedVariantId } = useProductDetail();
  const { theme, editor } = useRuntime();
  const [idx, setIdx] = useState(0);
  const [lightbox, setLightbox] = useState(false);

  const aspect = (node.props.aspect as string) || "square";
  const showThumbnails = node.props.showThumbnails !== false;
  const zoomOnClick = node.props.zoomOnClick !== false;

  const images = useMemo(() => {
    if (!product) return [];
    if (product.product_type === "simple") {
      return collectImages(product.main_image_url, product.image_urls);
    }
    const v = selectedVariantId
      ? product.variants?.find((item) => item.id === selectedVariantId)
      : product.variants?.[0];
    const vImgs = collectImages(v?.main_image_url, v?.image_urls);
    return vImgs.length > 0
      ? vImgs
      : collectImages(product.main_image_url, product.image_urls);
  }, [product, selectedVariantId]);

  useEffect(() => {
    setIdx(0);
  }, [selectedVariantId]);

  const aspectClass =
    aspect === "portrait"
      ? "aspect-[3/4]"
      : aspect === "landscape"
        ? "aspect-video"
        : "aspect-square";

  if (images.length === 0) {
    return (
      <div
        className={cn(
          aspectClass,
          "flex items-center justify-center border",
        )}
        style={{
          borderRadius: theme.radius,
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
        }}
      >
        <Package className="h-16 w-16 opacity-25" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div
        className={cn(
          aspectClass,
          "relative overflow-hidden border",
        )}
        style={resolvePartCss(node, "mainImage", {
          borderRadius: theme.radius,
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
        })}
        {...partStudioAttrs(node, region, "mainImage", "Main Image", editor)}
      >
        <img
          src={images[idx]}
          alt={product?.product_name}
          onClick={() => zoomOnClick && setLightbox(true)}
          className={cn(
            "h-full w-full object-contain",
            zoomOnClick && "cursor-zoom-in",
          )}
        />
        {zoomOnClick && (
          <button
            type="button"
            aria-label="Zoom image"
            onClick={() => setLightbox(true)}
            className="absolute top-3 right-3 rounded-full bg-white/85 p-2 shadow-xs hover:bg-white"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
        )}
        {images.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous image"
              onClick={() =>
                setIdx((i) => (i - 1 + images.length) % images.length)
              }
              className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/85 p-1.5 shadow-xs hover:bg-white"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Next image"
              onClick={() => setIdx((i) => (i + 1) % images.length)}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/85 p-1.5 shadow-xs hover:bg-white"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}
      </div>

      {showThumbnails && images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto">
          {images.map((url, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setIdx(i)}
              className={cn(
                "h-16 w-16 shrink-0 overflow-hidden border-2 transition-opacity",
                i === idx
                  ? "border-zinc-900 opacity-100"
                  : "border-transparent opacity-55 hover:opacity-100",
              )}
              style={resolvePartCss(node, "thumbnail", {
                borderRadius: theme.radius,
              })}
              {...partStudioAttrs(node, region, "thumbnail", "Thumbnails", editor)}
            >
              <img src={url} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}

      {lightbox && (
        <div
          onClick={() => setLightbox(false)}
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/90 p-6"
        >
          <button
            type="button"
            onClick={() => setLightbox(false)}
            className="absolute top-5 right-5 text-white hover:opacity-75"
          >
            <X className="h-7 w-7" />
          </button>
          <img
            src={images[idx]}
            alt={product?.product_name}
            className="max-h-[88vh] max-w-full object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}

const SWATCH_COLORS: Record<string, string> = {
  black: "#111827",
  white: "#ffffff",
  red: "#ef4444",
  blue: "#2563eb",
  navy: "#1e3a8a",
  green: "#16a34a",
  yellow: "#eab308",
  gold: "#d97706",
  orange: "#ea580c",
  pink: "#ec4899",
  purple: "#7c3aed",
  brown: "#78350f",
  gray: "#6b7280",
  grey: "#6b7280",
  silver: "#cbd5e1",
};

function swatchColor(attr: string, val: string): string | null {
  const k = attr.toLowerCase();
  if (!k.includes("color") && !k.includes("colour") && !k.includes("shade")) {
    return null;
  }
  const v = val.trim().toLowerCase();
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)) return v;
  return SWATCH_COLORS[v] ?? null;
}

function pickBestVariant(
  variants: StorefrontVariantLike[],
  attr: string,
  val: string,
  current: StorefrontVariantLike | null | undefined,
): StorefrontVariantLike | undefined {
  const list = variants.filter((v) => v.attributes[attr] === val);
  if (list.length === 0) return undefined;
  return (
    list.find(
      (v) =>
        (v.stock_quantity ?? 0) > 0 &&
        Object.keys(v.attributes).every(
          (k) => k === attr || v.attributes[k] === current?.attributes[k],
        ),
    ) ??
    list.find((v) =>
      Object.keys(v.attributes).every(
        (k) => k === attr || v.attributes[k] === current?.attributes[k],
      ),
    ) ??
    list.find((v) => (v.stock_quantity ?? 0) > 0) ??
    list[0]
  );
}

function ProductBuyBoxWidget({
  node,
  region,
}: {
  node: CanvasNode;
  region: CanvasRegion;
}) {
  const { product, selectedVariantId, setSelectedVariantId } = useProductDetail();
  const { adapter, theme, breakpoint, editor } = useRuntime();
  const isMobile = breakpoint === "mobile";
  const [qty, setQty] = useState(1);

  const showSku = node.props.showSku !== false;
  const showStockStatus = node.props.showStockStatus !== false;
  const showQuantity = node.props.showQuantity !== false;
  const buttonText = String(node.props.buttonText ?? "Add to Cart");

  if (!product) {
    return (
      <div
        className="rounded-xl border border-dashed p-8 text-center text-sm opacity-60"
        style={{ borderColor: theme.colors.border }}
      >
        Select a product in the preview bar to inspect Buy Box
      </div>
    );
  }

  const isVariable = product.product_type === "variable";
  const currentVariant = isVariable
    ? product.variants?.find((v) => v.id === selectedVariantId) ?? null
    : null;
  const displayPrice = isVariable ? currentVariant?.price : product.base_price;
  const displaySku = isVariable ? currentVariant?.sku : product.sku;
  const stockCount = isVariable ? (currentVariant?.stock_quantity ?? 0) : 99;
  const inStock = stockCount > 0;

  const attrKeys =
    isVariable && product.variants?.length
      ? Array.from(
          new Set(product.variants.flatMap((v) => Object.keys(v.attributes))),
        )
      : [];

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <h1
          className={cn(
            "font-bold tracking-tight",
            isMobile ? "text-xl" : "text-3xl",
          )}
          style={resolvePartCss(node, "title", { fontFamily: theme.fonts.heading })}
          {...partStudioAttrs(node, region, "title", "Product Title", editor)}
        >
          {product.product_name}
        </h1>
        {showSku && displaySku && (
          <p
            className="text-xs"
            style={{ fontFamily: theme.fonts.mono, color: theme.colors.textMuted }}
          >
            SKU: {displaySku}
          </p>
        )}
        {displayPrice != null && (
          <p
            className="pt-1 text-2xl font-bold tabular-nums"
            style={resolvePartCss(node, "price", { color: theme.colors.primary })}
            {...partStudioAttrs(node, region, "price", "Product Price", editor)}
          >
            ₦{displayPrice.toLocaleString()}
          </p>
        )}
      </div>

      {showStockStatus && (
        <span
          className={cn(
            "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
            !inStock
              ? "bg-red-100 text-red-700"
              : isVariable && stockCount <= 5
                ? "bg-amber-100 text-amber-800"
                : "bg-emerald-100 text-emerald-700",
          )}
        >
          {!inStock
            ? "Out of Stock"
            : isVariable && stockCount <= 5
              ? `Only ${stockCount} left`
              : "In Stock"}
        </span>
      )}

      {isVariable && product.variants && attrKeys.length > 0 && (
        <div className="space-y-4">
          {attrKeys.map((attr) => {
            const values = Array.from(
              new Set(
                product.variants!
                  .map((v) => v.attributes[attr])
                  .filter((x) => x !== undefined),
              ),
            );
            return (
              <div key={attr} className="space-y-2">
                <div className="flex justify-between text-xs font-medium">
                  <span className="uppercase tracking-wider opacity-70">
                    {attr}
                  </span>
                  <span>{currentVariant?.attributes[attr]}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {values.map((val) => {
                    const target = pickBestVariant(
                      product.variants!,
                      attr,
                      String(val),
                      currentVariant,
                    );
                    const selected = currentVariant?.attributes[attr] === val;
                    const available = product.variants!.some(
                      (v) =>
                        v.attributes[attr] === val &&
                        (v.stock_quantity ?? 0) > 0,
                    );
                    const swatch = swatchColor(attr, String(val));

                    return (
                      <button
                        key={String(val)}
                        type="button"
                        disabled={!target}
                        onClick={() => target && setSelectedVariantId(target.id)}
                        className={cn(
                          "inline-flex items-center gap-2 border px-3.5 py-2 text-xs font-medium transition-all",
                          selected
                            ? "border-zinc-900 bg-zinc-900 text-white"
                            : "bg-white hover:border-zinc-500",
                          !available && "opacity-40 line-through",
                        )}
                        style={{ borderRadius: theme.radius }}
                      >
                        {swatch && (
                          <span
                            className="h-3 w-3 rounded-full border border-black/20"
                            style={{ backgroundColor: swatch }}
                          />
                        )}
                        <span>{String(val)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showQuantity && (
        <div className="space-y-1.5">
          <Label className="text-xs uppercase tracking-wider opacity-70">
            Quantity
          </Label>
          <div className="inline-flex items-center rounded-lg border bg-white">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              className="h-9 w-9 text-sm font-semibold hover:bg-zinc-50"
            >
              -
            </button>
            <span className="w-10 text-center text-sm font-medium tabular-nums">
              {qty}
            </span>
            <button
              type="button"
              onClick={() => setQty((q) => q + 1)}
              className="h-9 w-9 text-sm font-semibold hover:bg-zinc-50"
            >
              +
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        disabled={!inStock}
        onClick={() => {
          if (adapter.mode === "studio") return;
          if (isVariable && !selectedVariantId) {
            toast.error("Select a variant first");
            return;
          }
          void adapter.onAddToCart(
            product.product_id,
            isVariable ? selectedVariantId : null,
            qty,
          );
        }}
        className="w-full py-3.5 text-sm font-semibold text-white flex items-center justify-center gap-2 transition-opacity hover:opacity-90 disabled:opacity-45"
        style={resolvePartCss(node, "cta", {
          backgroundColor: theme.colors.primary,
          borderRadius: theme.radius,
        })}
        {...partStudioAttrs(node, region, "cta", "Add to Cart Button", editor)}
      >
        <ShoppingCart className="h-4 w-4" />
        {buttonText}
      </button>
    </div>
  );
}

function ProductTabsWidget({
  node,
  region,
}: {
  node: CanvasNode;
  region: CanvasRegion;
}) {
  const { product } = useProductDetail();
  const { theme, editor } = useRuntime();
  const tabs = Array.isArray(node.props.tabs)
    ? (node.props.tabs as Array<{ id: string; label: string; content: string }>)
    : [];
  const [activeId, setActiveId] = useState(tabs[0]?.id ?? "");

  if (tabs.length === 0) return null;
  const active = tabs.find((t) => t.id === activeId) ?? tabs[0];
  const body =
    active.id === "desc" && product?.product_description
      ? product.product_description
      : active.content;

  return (
    <div className="space-y-4">
      <div
        className="flex gap-6 border-b"
        style={resolvePartCss(node, "tab", { borderColor: theme.colors.border })}
        {...partStudioAttrs(node, region, "tab", "Tab Headers", editor)}
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveId(tab.id)}
            className={cn(
              "pb-3 text-sm font-medium border-b-2 transition-colors",
              tab.id === active.id
                ? "border-zinc-900 text-zinc-950"
                : "border-transparent opacity-60 hover:opacity-100",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <p
        className="text-sm leading-relaxed max-w-3xl"
        style={resolvePartCss(node, "panel", { color: theme.colors.textMuted })}
        {...partStudioAttrs(node, region, "panel", "Tab Content", editor)}
      >
        {body}
      </p>
    </div>
  );
}

function RelatedProductsWidget({
  node,
  region,
}: {
  node: CanvasNode;
  region: CanvasRegion;
}) {
  const { products, currentProduct, breakpoint, theme } = useRuntime();
  const isMobile = breakpoint === "mobile";
  const title = String(node.props.title ?? "Related Products");
  const limit = Number(node.props.limit ?? 4);
  const columns = Number(node.props.columns ?? 4);
  const effectiveCols =
    breakpoint === "mobile"
      ? Math.min(2, columns)
      : breakpoint === "tablet"
        ? Math.min(2, columns)
        : columns;

  const items = products
    .filter((p) => p.product_id !== currentProduct?.product_id)
    .slice(0, limit);

  if (items.length === 0) return null;

  return (
    <div className="space-y-5 border-t pt-8" style={{ borderColor: theme.colors.border }}>
      <h2
        className={cn(
          "font-bold tracking-tight",
          isMobile ? "text-lg" : "text-2xl",
        )}
        style={{ fontFamily: theme.fonts.heading }}
      >
        {title}
      </h2>
      <div
        className={cn("grid", isMobile ? "gap-3" : "gap-5")}
        style={{
          gridTemplateColumns: `repeat(${effectiveCols}, minmax(0, 1fr))`,
        }}
      >
        {items.map((p) => (
          <ProductCard
            key={p.product_id}
            node={node}
            region={region}
            product={p}
            showPrice
            showVariantCount
            cardStyle="bordered"
          />
        ))}
      </div>
    </div>
  );
}

function NewsletterWidget({
  node,
  region,
}: {
  node: CanvasNode;
  region: CanvasRegion;
}) {
  const { adapter, theme, breakpoint, editor } = useRuntime();
  const isMobile = breakpoint === "mobile";
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const title = String(node.props.title ?? "Join Our List");
  const subtitle = String(node.props.subtitle ?? "");
  const placeholder = String(node.props.placeholder ?? "you@domain.com");
  const buttonText = String(node.props.buttonText ?? "Subscribe");
  const collectNames = Boolean(node.props.collectNames ?? false);
  const successMessage = String(node.props.successMessage ?? "Thanks for subscribing!");

  return (
    <div className="text-center space-y-3">
      <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10">
        <Mail className="h-5 w-5" />
      </div>
      <h2
        className={cn(
          "font-bold tracking-tight",
          isMobile ? "text-xl" : "text-3xl",
        )}
        style={resolvePartCss(node, "heading", { fontFamily: theme.fonts.heading })}
        {...partStudioAttrs(node, region, "heading", "Heading", editor)}
      >
        {title}
      </h2>
      {subtitle && (
        <p
          className="text-sm opacity-75"
          style={resolvePartCss(node, "subtitle")}
          {...partStudioAttrs(node, region, "subtitle", "Subtitle", editor)}
        >
          {subtitle}
        </p>
      )}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!email.trim() || submitting) return;
          setSubmitting(true);
          try {
            if (adapter.mode !== "studio" && adapter.onSubscribe) {
              await adapter.onSubscribe({
                email: email.trim(),
                first_name: collectNames ? firstName.trim() || undefined : undefined,
                last_name: collectNames ? lastName.trim() || undefined : undefined,
              });
            }
            if (adapter.onTrackEvent) {
              await adapter.onTrackEvent({
                event_type: "subscribe",
                metadata: { source: "newsletter", collect_names: collectNames },
              });
            }
            toast.success(successMessage);
            setEmail("");
            setFirstName("");
            setLastName("");
          } catch (err) {
            toast.error(
              err instanceof Error ? err.message : "Could not subscribe. Please try again.",
            );
          } finally {
            setSubmitting(false);
          }
        }}
        className={cn(
          "pt-2 flex gap-2 max-w-md mx-auto",
          isMobile ? "flex-col" : "flex-row",
          collectNames && "flex-wrap",
        )}
      >
        {collectNames && (
          <div className={cn("grid gap-2 w-full", isMobile ? "grid-cols-1" : "grid-cols-2")}>
            <input
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="First name (optional)"
              className="h-11 w-full bg-white px-4 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
              style={resolvePartCss(node, "firstName", { borderRadius: theme.radius })}
              {...partStudioAttrs(node, region, "firstName", "First Name Input", editor)}
            />
            <input
              type="text"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Last name (optional)"
              className="h-11 w-full bg-white px-4 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
              style={resolvePartCss(node, "lastName", { borderRadius: theme.radius })}
              {...partStudioAttrs(node, region, "lastName", "Last Name Input", editor)}
            />
          </div>
        )}
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={placeholder}
          className="h-11 flex-1 bg-white px-4 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
          style={resolvePartCss(node, "input", { borderRadius: theme.radius })}
          {...partStudioAttrs(node, region, "input", "Email Input", editor)}
        />
        <button
          type="submit"
          disabled={submitting}
          className="h-11 px-6 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
          style={resolvePartCss(node, "button", {
            backgroundColor: theme.colors.accent,
            borderRadius: theme.radius,
          })}
          {...partStudioAttrs(node, region, "button", "Submit Button", editor)}
        >
          {submitting ? "Please wait…" : buttonText}
        </button>
      </form>
    </div>
  );
}
