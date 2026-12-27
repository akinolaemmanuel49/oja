import { lazy, useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { Toaster } from "@oja/ui";

// Pages
const StorefrontHomePage = lazy(() => import("./pages/StorefrontHome"));
const StorefrontProductsPage = lazy(() => import("./pages/StorefrontProducts"));
const StorefrontProductDetailPage = lazy(
  () => import("./pages/StorefrontProductDetail"),
);
const StorefrontCustomPage = lazy(
  () => import("./pages/StorefrontCustomPage"),
);
const StorefrontNotFoundPage = lazy(() => import("./pages/StorefrontNotFound"));
const PaymentCallbackPage = lazy(() => import("./pages/PaymentCallback"));

// Utils
import { getStorefrontRoutingMode } from "./utils/subdomain";

// Shop (customer auth, cart, checkout)
import { CartDrawer } from "./shop/CartDrawer";
import { FloatingCartBar } from "./shop/FloatingCartBar";
import { OrdersDialog } from "./shop/OrdersDialog";
import { ShopProvider } from "./shop/shopContext";
import { SignInDialog } from "./shop/SignInDialog";
import { SupportWidget } from "./shop/SupportWidget";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 5 * 60 * 1000, // 5 minutes - storefronts don't change often
    },
  },
});

interface StorefrontAppProps {
  storefrontSlug: string;
  routerBasename?: string;
}

function ScrollToTop() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname, search]);
  return null;
}

/**
 * Main Storefront Application Component
 *
 * Supports both subdomain routing (`janes.localhost:5174/products`) and
 * path-based routing (`localhost:5174/janes/products`) via `VITE_STOREFRONT_ROUTING_MODE`.
 */
export default function StorefrontApp({
  storefrontSlug,
  routerBasename,
}: StorefrontAppProps) {
  const routingMode = getStorefrontRoutingMode();

  if (!storefrontSlug) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center max-w-md px-4">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            Store Not Found
          </h1>
          <p className="text-gray-600 mb-6">
            Unable to detect store from URL. Please use the format:
          </p>
          <code className="block bg-gray-100 p-4 rounded text-sm">
            {routingMode === "path"
              ? "yourstore.com/yourstore"
              : "yourstore.localhost:5174"}
          </code>
        </div>
      </div>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <ShopProvider storefrontSlug={storefrontSlug}>
        <BrowserRouter basename={routerBasename}>
          <ScrollToTop />
          <Routes>
            {/* Home page */}
            <Route
              path="/"
              element={<StorefrontHomePage storefrontSlug={storefrontSlug} />}
            />

            {/* Products listing page */}
            <Route
              path="/products"
              element={<StorefrontProductsPage storefrontSlug={storefrontSlug} />}
            />

            {/* Product detail page */}
            <Route
              path="/products/:productId"
              element={
                <StorefrontProductDetailPage storefrontSlug={storefrontSlug} />
              }
            />

            {/* Payment callback (Paystack redirects here) */}
            <Route path="/payment-callback" element={<PaymentCallbackPage />} />

            {/* 404 fallback */}
            <Route
              path="/404"
              element={<StorefrontNotFoundPage storefrontSlug={storefrontSlug} />}
            />

            {/* Dynamic storefront pages (single & nested slugs, falls back to 404) */}
            <Route
              path="/*"
              element={<StorefrontCustomPage storefrontSlug={storefrontSlug} />}
            />
          </Routes>

          <FloatingCartBar />
          <SupportWidget />
          <CartDrawer />
          <SignInDialog />
          <OrdersDialog />
          <Toaster />
        </BrowserRouter>
      </ShopProvider>
    </QueryClientProvider>
  );
}
