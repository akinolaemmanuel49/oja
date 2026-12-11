import { useMemo, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  StorefrontRenderer as SharedStorefrontRenderer,
  ProductImagesRenderer,
  type PageSpec,
  type StorefrontAdapter,
} from "@oja/storefront-renderer";
import type { StorefrontProduct } from "@/types/storefront.product";
import { useStorefront } from "@/hooks/useStorefront";
import { useShop } from "@/hooks/useShop";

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
  const { mode, getProductPath } = useStorefront();
  const { addItem } = useShop();

  const adapter = useMemo<StorefrontAdapter>(
    () => ({
      mode,
      getProductPath,
      onNavigate: (path) => navigate(path),
      onAddToCart: (productId, variantId, quantity) =>
        addItem(productId, variantId, quantity),
    }),
    [mode, getProductPath, navigate, addItem],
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
