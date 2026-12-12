import { useState, useMemo } from "react";
import { useParams, useSearchParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@oja/ui";
import {
  ArrowLeft,
  Monitor,
  Tablet,
  Smartphone,
  Loader2,
  Package,
} from "lucide-react";
import { fetchStorefront } from "@/api/storefronts/fetchStorefront";
import { fetchStorefrontProducts } from "@/api/storefronts/fetchStorefrontProducts";
import { fetchStorefrontDesign } from "@/api/storefronts/fetchStorefrontDesign";
import { StorefrontProvider } from "@/contexts/StorefrontContext";
import {
  isV2Design,
  createDefaultDesign,
  findPageByKindOrSlug,
  type Breakpoint,
  type StorefrontDesign,
} from "@/types/storefront.design";
import { StorefrontRenderer } from "./components/StorefrontRenderer";

export default StorefrontPreviewPage;

export function StorefrontPreviewPage() {
  const { storeId: storefrontId } = useParams<{ storeId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [viewMode, setViewMode] = useState<Breakpoint>("desktop");
  const [selectedProductId, setSelectedProductId] = useState<string>("");

  const pageParam = searchParams.get("page") || "home";
  const productIdParam = searchParams.get("productId") || "";

  const {
    data: storefront,
    isLoading: isLoadingStorefront,
    error: storefrontError,
  } = useQuery({
    queryKey: ["storefront", storefrontId!],
    queryFn: fetchStorefront,
    enabled: !!storefrontId,
  });

  const { data: productsRes, isLoading: isLoadingProducts } = useQuery({
    queryKey: ["storefront-products", storefrontId!, 1, 100],
    queryFn: fetchStorefrontProducts,
    enabled: !!storefrontId,
  });

  const { data: designData, isLoading: isLoadingDesign } = useQuery({
    queryKey: ["storefront-design", storefrontId!],
    queryFn: fetchStorefrontDesign,
    enabled: !!storefrontId,
  });

  const storefrontProducts = useMemo(
    () => productsRes?.data ?? [],
    [productsRes],
  );

  const design: StorefrontDesign | null = useMemo(() => {
    if (!storefrontId || !storefront) return null;
    const raw = designData ?? storefront.design_config;
    if (isV2Design(raw)) return raw;
    return createDefaultDesign(storefrontId, storefront.name);
  }, [storefrontId, storefront, designData]);

  const currentPage = useMemo(() => {
    if (!design) return undefined;
    return (
      design.pages.find((p) => p.id === pageParam) ||
      findPageByKindOrSlug(design, pageParam) ||
      design.pages[0]
    );
  }, [design, pageParam]);

  const activeProductId =
    selectedProductId ||
    productIdParam ||
    storefrontProducts[0]?.product_id ||
    "";

  const currentProduct = useMemo(() => {
    if (!storefrontProducts.length) return undefined;
    return (
      storefrontProducts.find((p) => p.product_id === activeProductId) ??
      storefrontProducts[0]
    );
  }, [storefrontProducts, activeProductId]);

  const selectPage = (pageKey: string, extra?: Record<string, string>) => {
    const next = new URLSearchParams(searchParams);
    next.set("page", pageKey);
    if (extra) {
      Object.entries(extra).forEach(([k, v]) => next.set(k, v));
    }
    setSearchParams(next);
  };

  const handleNavigate = (path: string) => {
    const clean = path.split("?")[0];
    if (clean === "/" || clean === "") {
      selectPage("home");
      return;
    }
    if (clean === "/products") {
      selectPage("products");
      return;
    }
    if (clean.startsWith("/products/")) {
      const prodId = clean.replace("/products/", "");
      setSelectedProductId(prodId);
      selectPage("product_detail", { productId: prodId });
      return;
    }
    const slug = clean.replace(/^\//, "");
    selectPage(slug);
  };

  const loading = isLoadingStorefront || isLoadingProducts || isLoadingDesign;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">
            Loading storefront preview...
          </p>
        </div>
      </div>
    );
  }

  if (storefrontError || !design || !currentPage || !storefrontId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 dark:bg-slate-950">
        <div className="text-center space-y-4">
          <p className="text-destructive font-medium">
            Failed to load storefront preview.
          </p>
          <Button
            variant="outline"
            onClick={() => navigate(`/storefronts/${storefrontId}/designer`)}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Studio
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-200/70 dark:bg-slate-950">
      <header className="sticky top-0 z-50 h-14 px-4 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/storefronts/${storefrontId}/designer`)}
            className="gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" />
            Studio
          </Button>
          <div className="h-5 w-px bg-slate-200 dark:bg-slate-800" />
          <span className="text-sm font-semibold truncate">
            {storefront?.name || "Storefront"} Preview
          </span>

          <div className="hidden md:flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 ml-2">
            {design.pages.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => selectPage(p.slug || p.kind)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  currentPage.id === p.id
                    ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
                }`}
              >
                {p.title}
              </button>
            ))}
          </div>

          {currentPage.kind === "product_detail" &&
            storefrontProducts.length > 0 && (
              <div className="flex items-center gap-1.5 ml-2">
                <Package className="w-3.5 h-3.5 text-slate-400" />
                <select
                  value={currentProduct?.product_id ?? ""}
                  onChange={(e) => {
                    setSelectedProductId(e.target.value);
                    selectPage("product_detail", { productId: e.target.value });
                  }}
                  className="text-xs border border-slate-200 dark:border-slate-700 rounded-md px-2 py-1 bg-white dark:bg-slate-900 max-w-[180px]"
                >
                  {storefrontProducts.map((p) => (
                    <option key={p.product_id} value={p.product_id}>
                      {p.product_name}
                    </option>
                  ))}
                </select>
              </div>
            )}
        </div>

        <div className="flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
          <button
            type="button"
            onClick={() => setViewMode("desktop")}
            title="Desktop"
            className={`p-1.5 rounded-md transition-colors ${
              viewMode === "desktop"
                ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            <Monitor className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode("tablet")}
            title="Tablet"
            className={`p-1.5 rounded-md transition-colors ${
              viewMode === "tablet"
                ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            <Tablet className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode("mobile")}
            title="Mobile"
            className={`p-1.5 rounded-md transition-colors ${
              viewMode === "mobile"
                ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            <Smartphone className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="flex-1 p-4 md:p-8 flex justify-center items-start overflow-auto">
        <div
          className="bg-white shadow-2xl rounded-lg overflow-hidden transition-all duration-300 border border-slate-200 dark:border-slate-800"
          style={{
            width:
              viewMode === "mobile"
                ? 390
                : viewMode === "tablet"
                ? 768
                : "100%",
            maxWidth: viewMode === "desktop" ? 1360 : undefined,
            minHeight: "80vh",
          }}
        >
          <StorefrontProvider storefrontId={storefrontId} mode="preview">
            <StorefrontRenderer
              design={design}
              page={currentPage}
              storefrontProducts={storefrontProducts}
              currentProduct={currentProduct}
              forcedBreakpoint={viewMode}
              mode="preview"
              onNavigate={handleNavigate}
            />
          </StorefrontProvider>
        </div>
      </main>
    </div>
  );
}
