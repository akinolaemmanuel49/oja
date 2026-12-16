import { useStorefrontPage } from "@/hooks/useStorefrontPage";
import { StorefrontProvider } from "@/contexts/StorefrontContext";
import { StorefrontRenderer } from "@/components/StorefrontRenderer";
import { StorefrontLoader } from "@/components/StorefrontLoader";
import { StorefrontError } from "@/components/StorefrontError";
import { SEO } from "@/components/SEO";
import {
  WebSiteSchema,
  OrganizationSchema,
  BreadcrumbSchema,
} from "@/components/StructuredData";
import { getStorefrontUrl } from "@/utils/subdomain";

interface StorefrontHomeProps {
  storefrontSlug: string;
}

export default function StorefrontHome({ storefrontSlug }: StorefrontHomeProps) {
  const {
    storefront,
    products,
    design,
    page,
    isLoading,
    error,
    isStorefrontActive,
    isPageConfigured,
  } = useStorefrontPage({ storefrontSlug, pageType: "home" });

  if (isLoading) return <StorefrontLoader />;
  if (error)
    return (
      <StorefrontError
        title="Store Not Found"
        message={`The store "${storefrontSlug}" could not be found.`}
      />
    );
  if (!storefront)
    return (
      <StorefrontError
        title="Store Not Found"
        message="This store does not exist or is no longer available."
      />
    );
  if (!isStorefrontActive)
    return (
      <StorefrontError
        title="Store Unavailable"
        message="This store is currently unavailable. Please check back later."
      />
    );
  if (products.length === 0)
    return (
      <StorefrontError
        title="Store has no products"
        message="This store isn't currently stocked. Please check back later."
      />
    );
  if (!isPageConfigured || !design || !page)
    return (
      <StorefrontError
        title="Store Not Configured"
        message="This store has not been properly configured yet. Please contact the store owner."
      />
    );

  const storeUrl = getStorefrontUrl(storefrontSlug);
  const meta = page.meta;
  const seoTitle =
    storefront.meta_title || meta?.title || `${storefront.name} — Online Store`;
  const seoDescription =
    storefront.meta_description ||
    meta?.description ||
    `${storefront.name} — browse products and shop online.`;
  const seoImage = meta?.ogImage || storefront.og_image || "";
  const storeLogo = storefront.favicon || storefront.og_image || undefined;

  return (
    <>
      <SEO
        storefrontSlug={storefrontSlug}
        title={seoTitle}
        description={seoDescription}
        image={seoImage}
        url={storeUrl}
        type="website"
        noIndex={Boolean(meta?.noIndex)}
        keywords={[
          storefront.name,
          "shop",
          "online store",
          "buy",
          ...(meta?.keywords ?? []),
        ]}
      />

      <WebSiteSchema
        name={storefront.name}
        url={storeUrl}
        description={seoDescription}
        logo={storeLogo}
      />
      <OrganizationSchema
        name={storefront.name}
        url={storeUrl}
        description={seoDescription}
        logo={storeLogo}
      />
      <BreadcrumbSchema items={[{ name: "Home", url: storeUrl }]} />

      <StorefrontProvider
        storefrontId={storefront.id}
        storefrontSlug={storefrontSlug}
        mode="storefront"
      >
        <StorefrontRenderer
          design={design}
          page={page}
          storefrontProducts={products}
        />
      </StorefrontProvider>
    </>
  );
}
