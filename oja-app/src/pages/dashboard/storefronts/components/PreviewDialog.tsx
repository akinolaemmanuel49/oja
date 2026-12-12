import React, { useState, useMemo } from "react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@oja/ui";
import {
  Monitor,
  Tablet,
  Smartphone,
  X,
  ExternalLink,
  Package,
} from "lucide-react";
import {
  findPageByKindOrSlug,
  type Breakpoint,
  type StorefrontDesign,
} from "@/types/storefront.design";
import type { StorefrontProduct } from "@/types/storefront.product";
import { StorefrontProvider } from "@/contexts/StorefrontContext";
import { StorefrontRenderer } from "./StorefrontRenderer";

interface PreviewDialogProps {
  open: boolean;
  onClose: () => void;
  design: StorefrontDesign;
  activePageId: string;
  onPageChange: (pageId: string) => void;
  storefrontProducts?: StorefrontProduct[];
  onOpenStandalonePreview?: () => void;
}

export const PreviewDialog: React.FC<PreviewDialogProps> = ({
  open,
  onClose,
  design,
  activePageId,
  onPageChange,
  storefrontProducts = [],
  onOpenStandalonePreview,
}) => {
  const [viewMode, setViewMode] = useState<Breakpoint>("desktop");
  const [previewProductId, setPreviewProductId] = useState<string>(
    storefrontProducts[0]?.product_id ?? "",
  );

  const currentPage = useMemo(
    () => design.pages.find((p) => p.id === activePageId) || design.pages[0],
    [design.pages, activePageId],
  );

  const currentProduct = useMemo(() => {
    if (!storefrontProducts.length) return undefined;
    return (
      storefrontProducts.find((p) => p.product_id === previewProductId) ??
      storefrontProducts[0]
    );
  }, [storefrontProducts, previewProductId]);

  const handleNavigate = (path: string) => {
    const clean = path.split("?")[0];
    if (clean === "/" || clean === "") {
      const home = design.pages.find((p) => p.kind === "home");
      if (home) onPageChange(home.id);
      return;
    }
    if (clean === "/products") {
      const productsPage = design.pages.find((p) => p.kind === "products");
      if (productsPage) onPageChange(productsPage.id);
      return;
    }
    if (clean.startsWith("/products/")) {
      const prodId = clean.replace("/products/", "");
      setPreviewProductId(prodId);
      const detailPage = design.pages.find((p) => p.kind === "product_detail");
      if (detailPage) onPageChange(detailPage.id);
      return;
    }
    const matchedPage = findPageByKindOrSlug(design, clean);
    if (matchedPage) onPageChange(matchedPage.id);
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen: boolean) => !isOpen && onClose()}>
      <DialogContent className="max-w-[95vw] w-[1400px] h-[90vh] flex flex-col p-0 gap-0 overflow-hidden">
        <DialogHeader className="px-5 py-3 border-b bg-slate-50/80 dark:bg-slate-900/80 flex flex-row items-center justify-between space-y-0 shrink-0">
          <div className="flex items-center gap-4 min-w-0">
            <DialogTitle className="text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
              Live Storefront Preview
            </DialogTitle>

            <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 p-0.5 overflow-x-auto max-w-[480px]">
              {design.pages.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onPageChange(p.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                    currentPage?.id === p.id
                      ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
                  }`}
                >
                  {p.title}
                </button>
              ))}
            </div>

            {currentPage?.kind === "product_detail" &&
              storefrontProducts.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 text-slate-400" />
                  <select
                    value={currentProduct?.product_id ?? ""}
                    onChange={(e) => setPreviewProductId(e.target.value)}
                    className="text-xs border border-slate-200 dark:border-slate-700 rounded-md px-2 py-1 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 max-w-[180px]"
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

          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-lg bg-slate-200/70 dark:bg-slate-800 p-0.5">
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

            {onOpenStandalonePreview && (
              <Button
                variant="outline"
                size="sm"
                onClick={onOpenStandalonePreview}
                className="h-8 text-xs gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open Tab
              </Button>
            )}

            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="h-8 w-8"
              aria-label="Close preview"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-auto bg-slate-200/70 dark:bg-slate-950 p-4 md:p-6 flex justify-center items-start">
          <div
            className="bg-white shadow-2xl rounded-lg overflow-hidden transition-all duration-300 border border-slate-200 dark:border-slate-800"
            style={{
              width:
                viewMode === "mobile"
                  ? 390
                  : viewMode === "tablet"
                  ? 768
                  : "100%",
              maxWidth: viewMode === "desktop" ? 1320 : undefined,
              minHeight: "100%",
            }}
          >
            {currentPage && (
              <StorefrontProvider
                storefrontId={design.storefrontId || "preview"}
                mode="preview"
              >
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
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
