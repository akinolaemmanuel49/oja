import { useMemo, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  StorefrontRenderer as SharedStorefrontRenderer,
  ProductImagesRenderer,
  type PageSpec,
  type StorefrontAdapter,
} from "@oja/storefront-renderer";
import { toast } from "@oja/ui";
import type { StorefrontProduct } from "@/types/storefront.product";
import { useStorefront } from "@/hooks/useStorefront";
import apiClient from "@/api/client";

export { ProductImagesRenderer };

interface StorefrontRendererProps {
  spec: PageSpec;
  storefrontProducts?: StorefrontProduct[];
  currentProduct?: StorefrontProduct;
  productSelector?: ReactNode;
}

export function StorefrontRenderer({
  spec,
  storefrontProducts = [],
  currentProduct,
  productSelector,
}: StorefrontRendererProps) {
  const navigate = useNavigate();
  const { mode, getProductPath, storefrontId } = useStorefront();

  const adapter = useMemo<StorefrontAdapter>(
    () => ({
      mode,
      getProductPath,
      onNavigate: (path) => navigate(path),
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
    [mode, getProductPath, navigate, storefrontId],
  );

  return (
    <SharedStorefrontRenderer
      spec={spec}
      adapter={adapter}
      storefrontProducts={storefrontProducts}
      currentProduct={currentProduct}
      productSelector={productSelector}
    />
  );
}
