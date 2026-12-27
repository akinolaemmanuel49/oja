import { useEffect, useMemo, useRef, type ReactNode } from "react";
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
import { subscribeToMailingList, trackAnalyticsEvent } from "@/shop/api";

interface StorefrontRendererProps {
  design: StorefrontDesign;
  page: StorefrontPage;
  storefrontProducts?: StorefrontProduct[];
  currentProduct?: StorefrontProduct;
  forcedBreakpoint?: Breakpoint;
  productSelector?: ReactNode;
  afterContent?: ReactNode;
}

export function StorefrontRenderer({
  design,
  page,
  storefrontProducts = [],
  currentProduct,
  forcedBreakpoint,
  productSelector,
  afterContent,
}: StorefrontRendererProps) {
  const navigate = useNavigate();
  const { mode, storefrontId, getProductPath } = useStorefront();
  const { cart, customer, deviceId, addItem, setCartOpen, setSignInOpen, setOrdersOpen } =
    useShop();

  const adapter = useMemo<StorefrontAdapter>(
    () => ({
      mode,
      getProductPath,
      onNavigate: (path) => navigate(path),
      onAddToCart: async (productId, variantId, quantity) => {
        void trackAnalyticsEvent({
          storefrontId,
          eventType: "add_to_cart",
          productId,
          sessionId: deviceId,
          metadata: { variant_id: variantId, quantity },
        }).catch(() => {});
        await addItem(productId, variantId, quantity);
      },
      onSubscribe: async ({ email, first_name, last_name }) => {
        await subscribeToMailingList({
          storefrontId,
          email,
          firstName: first_name,
          lastName: last_name,
          source: "newsletter",
        });
      },
      onTrackEvent: ({ event_type, product_id, metadata }) =>
        trackAnalyticsEvent({
          storefrontId,
          eventType: event_type,
          productId: product_id,
          sessionId: deviceId,
          metadata,
        }),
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
      storefrontId,
      deviceId,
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

  const trackedProductRef = useRef<string | null>(null);
  useEffect(() => {
    if (mode !== "storefront" || !currentProduct?.product_id) return;
    if (trackedProductRef.current === currentProduct.product_id) return;
    trackedProductRef.current = currentProduct.product_id;
    void trackAnalyticsEvent({
      storefrontId,
      eventType: "product_view",
      productId: currentProduct.product_id,
      sessionId: deviceId,
      metadata: {
        name: currentProduct.product_name,
        type: currentProduct.product_type,
      },
    }).catch(() => {});
  }, [currentProduct?.product_id, currentProduct?.product_name, currentProduct?.product_type, deviceId, mode, storefrontId]);

  return (
    <SharedStorefrontRenderer
      design={design}
      page={page}
      adapter={adapter}
      storefrontProducts={storefrontProducts}
      currentProduct={currentProduct}
      forcedBreakpoint={forcedBreakpoint}
      productSelector={productSelector}
      afterContent={afterContent}
    />
  );
}
