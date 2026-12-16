import { Navigate, useParams } from "react-router-dom";
import { normalizePageSlug } from "@oja/storefront-renderer";
import { useStorefrontPage } from "@/hooks/useStorefrontPage";
import { StorefrontProvider } from "@/contexts/StorefrontContext";
import { StorefrontRenderer } from "@/components/StorefrontRenderer";
import { StorefrontLoader } from "@/components/StorefrontLoader";
import { StorefrontError } from "@/components/StorefrontError";
import { SEO } from "@/components/SEO";
import { BreadcrumbSchema } from "@/components/StructuredData";
import { getStorefrontUrl } from "@/utils/subdomain";

interface StorefrontCustomPageProps {
  storefrontSlug: string;
}

export default function StorefrontCustomPage({
  storefrontSlug,
}: StorefrontCustomPageProps) {
  const params = useParams();
  const wildcardPath = params["*"] ?? "";
  const normalizedPath = normalizePageSlug(wildcardPath);

  const {
    storefront,
    products,
    design,
    page,
    isLoading,
    error,
    isStorefrontActive,
  } = useStorefrontPage({
    storefrontSlug,
    pageType: normalizedPath,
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
  if (!design || !page) {
    return <Navigate to="/404" replace />;
  }

  const storeUrl = getStorefrontUrl(storefrontSlug);
  const pageSlugPath = normalizePageSlug(page.slug);
  const fullPageUrl = `${storeUrl}${pageSlugPath}`;
  const meta = page.meta;

  return (
    <>
      <SEO
        storefrontSlug={storefrontSlug}
        title={meta?.title || `${page.title} — ${storefront.name}`}
        description={
          meta?.description || `${page.title} at ${storefront.name}.`
        }
        image={meta?.ogImage || storefront.og_image || ""}
        url={fullPageUrl}
        type="website"
        noIndex={Boolean(meta?.noIndex)}
        keywords={[
          page.title,
          storefront.name,
          "shop",
          ...(meta?.keywords ?? []),
        ]}
      />

      <BreadcrumbSchema
        items={[
          { name: "Home", url: storeUrl },
          { name: page.title, url: fullPageUrl },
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
        />
      </StorefrontProvider>
    </>
  );
}
