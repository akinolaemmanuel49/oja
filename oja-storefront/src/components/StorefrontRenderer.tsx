import { useMemo, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  StorefrontRenderer as SharedStorefrontRenderer,
  type Breakpoint,
  type StorefrontAdapter,
  type StorefrontDesign,
  type StorefrontPage,
} from "@oja/storefront-renderer";
import type { StorefrontProduct } from "@/types/storefront.product";
import { useStorefront } from "@/hooks/useStorefront";
import { useShop } from "@/hooks/useShop";

interface StorefrontRendererProps {
  design: StorefrontDesign;
  page: StorefrontPage;
  storefrontProducts?: StorefrontProduct[];
  currentProduct?: StorefrontProduct;
  forcedBreakpoint?: Breakpoint;
  productSelector?: ReactNode;
}

export function StorefrontRenderer({
  design,
  page,
  storefrontProducts = [],
  currentProduct,
  forcedBreakpoint,
  productSelector,
}: StorefrontRendererProps) {
  const navigate = useNavigate();
  const { mode, getProductPath } = useStorefront();
  const { cart, customer, addItem, setCartOpen, setSignInOpen, setOrdersOpen } =
    useShop();

  const adapter = useMemo<StorefrontAdapter>(
    () => ({
      mode,
      getProductPath,
      onNavigate: (path) => navigate(path),
      onAddToCart: (productId, variantId, quantity) =>
        addItem(productId, variantId, quantity),
      cartCount: cart?.count ?? 0,
      isSignedIn: Boolean(customer),
      onOpenCart: () => setCartOpen(true),
      onOpenAccount: () => {
        if (customer) {
          setOrdersOpen(true);
        } else {
          setSignInOpen(true);
        }
      },
    }),
    [
      mode,
      getProductPath,
      navigate,
      addItem,
      cart?.count,
      customer,
      setCartOpen,
      setOrdersOpen,
      setSignInOpen,
    ],
  );

  return (
    <SharedStorefrontRenderer
      design={design}
      page={page}
      adapter={adapter}
      storefrontProducts={storefrontProducts}
      currentProduct={currentProduct}
      forcedBreakpoint={forcedBreakpoint}
      productSelector={productSelector}
    />
  );
}
