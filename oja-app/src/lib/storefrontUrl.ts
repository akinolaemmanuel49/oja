export function getStorefrontPublicUrl(store: {
  slug: string;
  domain?: string | null;
}): string {
  const slug = store.slug.trim().replace(/^\/+|\/+$/g, "");
  const base = (
    import.meta.env.VITE_STOREFRONT_BASE_URL || "http://localhost:5174"
  )
    .trim()
    .replace(/\/+$/, "");

  let isLocalBase = false;
  try {
    const parsedBase = new URL(base);
    isLocalBase =
      parsedBase.hostname === "localhost" ||
      parsedBase.hostname === "127.0.0.1";
  } catch {
    isLocalBase = base.includes("localhost") || base.includes("127.0.0.1");
  }

  const customDomain = store.domain?.trim();
  if (!isLocalBase && customDomain) {
    return `https://${customDomain.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;
  }

  const routingMode = (
    import.meta.env.VITE_STOREFRONT_ROUTING_MODE || "subdomain"
  )
    .trim()
    .toLowerCase();

  if (routingMode === "path") {
    return `${base}/${slug}`;
  }

  try {
    const parsed = new URL(base);
    parsed.hostname = `${slug}.${parsed.hostname}`;
    return parsed.toString().replace(/\/+$/, "");
  } catch {
    return `${base}/${slug}`;
  }
}
