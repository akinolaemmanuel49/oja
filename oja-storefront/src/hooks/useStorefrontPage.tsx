import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  isV2Design,
  createDefaultDesign,
  findPageByKindOrSlug,
  type StorefrontDesign,
  type StorefrontPage,
} from "@oja/storefront-renderer";

import { fetchStorefrontBySlug } from "@/api/storefronts/fetchStorefrontBySlug";
import { fetchPublicStorefrontProducts } from "@/api/storefronts/fetchPublicStorefrontProducts";

import type { StorefrontProduct } from "@/types/storefront.product";
import type { Storefront } from "@/types/storefront";

interface UseStorefrontPageOptions {
  storefrontSlug: string;
  pageType: string; // 'home' | 'products' | 'product_detail' | custom slug
  productId?: string;
}

interface UseStorefrontPageResult {
  storefront: Storefront | null | undefined;
  products: StorefrontProduct[];
  currentProduct: StorefrontProduct | null | undefined;
  design: StorefrontDesign | null;
  page: StorefrontPage | null;
  isLoading: boolean;
  error: Error | null;
  isStorefrontActive: boolean;
  isPageConfigured: boolean;
  isProductFound: boolean;
  isProductVisible: boolean;
}

export function useStorefrontPage({
  storefrontSlug,
  pageType,
  productId,
}: UseStorefrontPageOptions): UseStorefrontPageResult {
  const {
    data: storefront,
    isLoading: isLoadingStorefront,
    error: storefrontError,
  } = useQuery({
    queryKey: ["storefront-by-slug", storefrontSlug],
    queryFn: fetchStorefrontBySlug,
  });

  const { data: productsResponse, isLoading: isLoadingProducts } = useQuery({
    queryKey: ["public-storefront-products", storefront?.id || "", 1, 100],
    queryFn: fetchPublicStorefrontProducts,
    enabled: !!storefront?.id,
  });

  const { design, page, currentProduct, allProducts } = useMemo(() => {
    if (!storefront) {
      return {
        design: null,
        page: null,
        currentProduct: null,
        allProducts: [] as StorefrontProduct[],
      };
    }

    const resolvedDesign = isV2Design(storefront.design_config)
      ? storefront.design_config
      : createDefaultDesign(storefront.id, storefront.name);

    const resolvedPage = findPageByKindOrSlug(resolvedDesign, pageType) ?? null;
    const allProducts = productsResponse?.data ?? [];

    const currentProduct = productId
      ? allProducts.find((p: StorefrontProduct) => p.product_id === productId)
      : null;

    return {
      design: resolvedDesign,
      page: resolvedPage,
      currentProduct,
      allProducts,
    };
  }, [storefront, productsResponse, pageType, productId]);

  const products = useMemo(() => allProducts, [allProducts]);

  const isLoading = isLoadingStorefront || isLoadingProducts;
  const error = storefrontError;

  const isStorefrontActive = storefront?.status === "active";
  const isPageConfigured = !!design && !!page;

  const isProductFound = !productId || !!currentProduct;
  const isProductVisible = currentProduct?.is_visible ?? true;

  return {
    storefront,
    products,
    currentProduct,
    design,
    page,
    isLoading,
    error,
    isStorefrontActive,
    isPageConfigured,
    isProductFound,
    isProductVisible,
  };
}
