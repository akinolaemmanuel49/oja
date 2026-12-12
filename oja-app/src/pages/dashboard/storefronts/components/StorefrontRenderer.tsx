import { useMemo, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  StorefrontRenderer as SharedStorefrontRenderer,
  type Breakpoint,
  type StorefrontAdapter,
  type StorefrontDesign,
  type StorefrontPage,
  type StudioEditorBridge,
} from "@oja/storefront-renderer";
import { toast } from "@oja/ui";
import type { StorefrontProduct } from "@/types/storefront.product";
import { useStorefront } from "@/hooks/useStorefront";
import apiClient from "@/api/client";

interface StorefrontRendererProps {
  design: StorefrontDesign;
  page: StorefrontPage;
  storefrontProducts?: StorefrontProduct[];
  currentProduct?: StorefrontProduct;
  forcedBreakpoint?: Breakpoint;
  editor?: StudioEditorBridge;
  productSelector?: ReactNode;
  onNavigate?: (path: string) => void;
  mode?: "studio" | "preview" | "storefront";
}

export function StorefrontRenderer({
  design,
  page,
  storefrontProducts = [],
  currentProduct,
  forcedBreakpoint,
  editor,
  productSelector,
  onNavigate,
  mode: modeOverride,
}: StorefrontRendererProps) {
  const navigate = useNavigate();
  const { mode, getProductPath, storefrontId } = useStorefront();

  const adapter = useMemo<StorefrontAdapter>(
    () => ({
      mode: modeOverride ?? (editor ? "studio" : mode),
      getProductPath: onNavigate
        ? (productId: string) => `/products/${productId}`
        : getProductPath,
      onNavigate: (path) => {
        if (onNavigate) {
          onNavigate(path);
          return;
        }
        navigate(path);
      },
      onAddToCart: async (productId, variantId, quantity) => {
        if (!storefrontId) {
          toast.error("No storefront selected");
          return;
        }
        try {
          await apiClient.post(
            "/carts/items",
            {
              product_id: productId,
              variant_id: variantId,
              quantity,
            },
            { params: { storefront_id: storefrontId } },
          );
          toast.success("Added to cart");
        } catch (err: unknown) {
          const detail =
            (err as { response?: { data?: { detail?: string } } })?.response
              ?.data?.detail ?? "Could not add to cart";
          toast.error(String(detail));
        }
      },
    }),
    [editor, mode, modeOverride, getProductPath, navigate, onNavigate, storefrontId],
  );

  return (
    <SharedStorefrontRenderer
      design={design}
      page={page}
      adapter={adapter}
      storefrontProducts={storefrontProducts}
      currentProduct={currentProduct}
      forcedBreakpoint={forcedBreakpoint}
      editor={editor}
      productSelector={productSelector}
    />
  );
}
