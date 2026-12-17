/**
 * Storefront Multi-Tenant URL & Routing Mode Utilities
 *
 * Supports two routing modes configured via `VITE_STOREFRONT_ROUTING_MODE`:
 * - `"subdomain"` (default): `http://janes.localhost:5174/products`
 * - `"path"` (deployments without custom wildcard domains): `https://localhost:5174/janes/products`
 */

export type StorefrontRoutingMode = "subdomain" | "path";

const RESERVED_ROOT_SEGMENTS = new Set(["payment-callback", "404"]);

export function getStorefrontRoutingMode(): StorefrontRoutingMode {
  const raw = String(
    import.meta.env.VITE_STOREFRONT_ROUTING_MODE ?? "",
  )
    .trim()
    .toLowerCase();
  return raw === "path" ? "path" : "subdomain";
}

/**
 * Extract subdomain (storefront slug) from hostname
 *
 * @param hostname - The hostname to parse (e.g., window.location.hostname)
 * @returns The subdomain/slug or null if not found
 */
export function extractSubdomain(hostname: string): string | null {
  const hostWithoutPort = hostname.split(":")[0];
  const parts = hostWithoutPort.split(".");

  if (parts.length < 2) {
    return null;
  }

  if (parts[parts.length - 1] === "localhost") {
    return parts[0] || null;
  }

  if (parts.length >= 3) {
    return parts[0];
  }

  return null;
}

/**
 * Extract storefront slug from the first URL path segment for path-based routing.
 * Returns null on `/` or reserved platform routes like `/payment-callback` and `/404`.
 */
export function extractSlugFromPath(pathname: string): string | null {
  const trimmed = pathname.replace(/^\/+/, "");
  if (!trimmed) return null;
  const firstSegment = trimmed.split("/")[0]?.trim().toLowerCase() ?? "";
  if (!firstSegment || RESERVED_ROOT_SEGMENTS.has(firstSegment)) {
    return null;
  }
  return firstSegment;
}

/**
 * Resolve the active storefront slug and React Router `basename` from location.
 */
export function resolveStorefrontSlug(
  loc: Pick<Location, "hostname" | "pathname" | "search">,
): { slug: string | null; routerBasename: string | undefined } {
  // Payment callbacks (Paystack) land on the bare host `/payment-callback?storefront_slug=<slug>`
  if (loc.pathname.startsWith("/payment-callback")) {
    const callbackSlug = new URLSearchParams(loc.search).get("storefront_slug");
    const slug =
      callbackSlug ||
      extractSubdomain(loc.hostname) ||
      null;
    return { slug, routerBasename: undefined };
  }

  if (getStorefrontRoutingMode() === "path") {
    const pathSlug = extractSlugFromPath(loc.pathname);
    if (pathSlug) {
      return {
        slug: pathSlug,
        routerBasename: `/${pathSlug}`,
      };
    }
    const subSlug = extractSubdomain(loc.hostname);
    return {
      slug: subSlug,
      routerBasename: undefined,
    };
  }

  const subSlug = extractSubdomain(loc.hostname);
  if (subSlug) {
    return {
      slug: subSlug,
      routerBasename: undefined,
    };
  }

  const pathSlug = extractSlugFromPath(loc.pathname);
  return {
    slug: pathSlug,
    routerBasename: pathSlug ? `/${pathSlug}` : undefined,
  };
}

/**
 * Check if current hostname has a valid subdomain
 */
export function hasSubdomain(hostname: string): boolean {
  return extractSubdomain(hostname) !== null;
}

/**
 * Build the full external storefront URL for a given slug and optional path.
 * Respects `VITE_STOREFRONT_ROUTING_MODE` ("subdomain" vs "path").
 */
export function getStorefrontUrl(slug: string, path: string = ""): string {
  const cleanPath =
    !path || path === "/"
      ? ""
      : path.startsWith("/")
        ? path
        : `/${path}`;

  if (getStorefrontRoutingMode() === "path") {
    return `${window.location.origin}/${slug}${cleanPath}`;
  }

  const { protocol, port, hostname } = window.location;
  const baseDomain = hostname.includes("localhost")
    ? "localhost"
    : hostname.split(".").slice(-2).join(".");
  const portPart = port ? `:${port}` : "";
  return `${protocol}//${slug}.${baseDomain}${portPart}${cleanPath}`;
}
