import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { useStorefrontPage } from "@/hooks/useStorefrontPage";
import { StorefrontProvider } from "@/contexts/StorefrontContext";
import { StorefrontRenderer } from "@/components/StorefrontRenderer";
import { StorefrontLoader } from "@/components/StorefrontLoader";
import { StorefrontError } from "@/components/StorefrontError";
import { SEO } from "@/components/SEO";
import { ProductSchema, BreadcrumbSchema } from "@/components/StructuredData";
import { getStorefrontUrl } from "@/utils/subdomain";
import { useStorefront } from "@/hooks/useStorefront";
import { fetchRecommendations } from "@/shop/api";


function ProductRecommendations({
  storefrontId,
  productId,
}: {
  storefrontId: string;
  productId: string;
}) {
  const navigate = useNavigate();
  const { getProductPath } = useStorefront();
  const { data = [] } = useQuery({
    queryKey: ["product-recommendations", storefrontId, productId],
    queryFn: () =>
      fetchRecommendations({ storefrontId, productId, limit: 6 }),
    enabled: Boolean(storefrontId && productId),
    retry: false,
  });

  const visibleItems =
    data.length >= 6
      ? data.slice(0, 6)
      : data.length >= 4
        ? data.slice(0, 4)
        : data.length >= 2
          ? data.slice(0, 2)
          : data;

  if (visibleItems.length === 0) return null;

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-12">
      <div className="mb-5 flex items-center gap-2">
        <Sparkles className="h-5 w-5 text-emerald-600" />
        <h2 className="text-xl font-semibold text-gray-900">
          You may also like
        </h2>
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        {visibleItems.map((item, idx) => (
          <button
            key={item.product_id}
            type="button"
            onClick={() => navigate(getProductPath(item.product_id))}
            className={`group rounded-lg border border-gray-200 bg-white p-2 text-left transition-shadow hover:shadow-md ${
              idx >= 4 ? "hidden md:block" : ""
            }`}
          >
            <div className="aspect-square overflow-hidden rounded bg-gray-100">
              {item.main_image_url ? (
                <img
                  src={item.main_image_url}
                  alt={item.product_name}
                  className="h-full w-full object-cover transition-transform group-hover:scale-105"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-gray-300">—</div>
              )}
            </div>
            <p className="mt-2 line-clamp-2 text-sm font-medium text-gray-900">
              {item.product_name}
            </p>
            {item.base_price != null && (
              <p className="mt-1 text-sm font-semibold text-emerald-700">
                ₦{item.base_price.toLocaleString()}
              </p>
            )}
          </button>
        ))}
      </div>
    </section>
  );
}

interface StorefrontProductDetailProps {
  storefrontSlug: string;
}

export default function StorefrontProductDetail({
  storefrontSlug,
}: StorefrontProductDetailProps) {
  const { productId } = useParams<{ productId: string }>();
  const navigate = useNavigate();

  const {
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
  } = useStorefrontPage({
    storefrontSlug,
    pageType: "product_detail",
    productId,
  });

  if (isLoading) return <StorefrontLoader />;
  if (error)
    return (
      <StorefrontError
        title="Store Not Found"
        message={`The store "${storefrontSlug}" could not be found.`}
      />
    );
  if (!storefront || !isStorefrontActive)
    return (
      <StorefrontError
        title="Store Unavailable"
        message="This store is currently unavailable."
      />
    );
  if (!isPageConfigured || !design || !page)
    return (
      <StorefrontError
        title="Product Not Available"
        message="Product details are not configured for this store."
      />
    );
  if (!isProductFound)
    return (
      <StorefrontError
        title="Product Not Found"
        message="The product you're looking for doesn't exist or is no longer available."
        actionLabel="Browse Products"
        onAction={() => navigate("/products")}
      />
    );
  if (!isProductVisible)
    return (
      <StorefrontError
        title="Product Not Available"
        message="This product is currently not available."
        actionLabel="Browse Products"
        onAction={() => navigate("/products")}
      />
    );

  const storeUrl = getStorefrontUrl(storefrontSlug);
  const productUrl = `${storeUrl}/products/${currentProduct?.product_id}`;

  let displayPrice = 0;
  if (currentProduct) {
    if (currentProduct.product_type === "simple") {
      displayPrice = currentProduct.base_price ?? 0;
    } else if (currentProduct.variants && currentProduct.variants.length > 0) {
      displayPrice = currentProduct.variants[0]?.price ?? 0;
    }
  }

  const productImage =
    currentProduct?.product_type === "simple"
      ? currentProduct.main_image_url
      : currentProduct?.variants?.[0]?.main_image_url;

  return (
    <>
      <SEO
        storefrontSlug={storefrontSlug}
        title={`${currentProduct?.product_name} — ${storefront.name}`}
        description={
          currentProduct?.product_description ||
          `${currentProduct?.product_name} available at ${storefront.name}.`
        }
        image={productImage || storefront.og_image || ""}
        url={productUrl}
        type="product"
        keywords={[
          currentProduct?.product_name || "",
          "product",
          "shop",
          storefront.name,
        ]}
      />

      {currentProduct && (
        <ProductSchema
          name={currentProduct.product_name}
          description={
            currentProduct.product_description || currentProduct.product_name
          }
          url={productUrl}
          image={productImage || undefined}
          sku={currentProduct.sku || undefined}
          price={displayPrice}
          priceCurrency="NGN"
          availability={
            currentProduct.product_type === "simple" ||
            (currentProduct.variants &&
              currentProduct.variants.some((v) => (v.stock_quantity ?? 0) > 0))
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock"
          }
          brand={storefront.name}
        />
      )}

      <BreadcrumbSchema
        items={[
          { name: "Home", url: storeUrl },
          { name: "Products", url: `${storeUrl}/products` },
          {
            name: currentProduct?.product_name || "Product",
            url: productUrl,
          },
        ]}
      />

      <StorefrontProvider
        storefrontId={storefront.id}
        storefrontSlug={storefrontSlug}
        mode="storefront"
      >
        <StorefrontRenderer
          design={design}
          page={page}
          storefrontProducts={products}
          currentProduct={currentProduct!}
          afterContent={
            currentProduct ? (
              <ProductRecommendations
                storefrontId={storefront.id}
                productId={currentProduct.product_id}
              />
            ) : undefined
          }
        />
      </StorefrontProvider>
    </>
  );
}
