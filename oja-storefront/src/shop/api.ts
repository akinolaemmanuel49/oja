import apiClient from "@/api/client";
import type {
  CartOut,
  CheckoutResult,
  CustomerMe,
  OrderOut,
} from "./types";

function readCookie(name: string): string | null {
  const match = document.cookie.match(
    new RegExp(`(?:^|; )${name}=([^;]*)`),
  );
  return match ? decodeURIComponent(match[1]) : null;
}

/**
 * Persist a per-device UUID so guests keep one cart per browser/device.
 * The id is also mirrored to a `device_id` cookie so the dashboard's
 * designer preview (localhost:5173) shares the same guest cart — the cookie
 * is the shared source of truth (localStorage is per-origin).
 */
export function getDeviceId(): string {
  const KEY = "oja_device_id";
  let id = localStorage.getItem(KEY);
  const cookieId = readCookie("device_id");

  if (!id && cookieId) {
    id = cookieId;
    localStorage.setItem(KEY, id);
  }
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(KEY, id);
  }
  try {
    document.cookie = `device_id=${encodeURIComponent(id)}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
  } catch {
    // cookies may be blocked; the header path still works
  }
  return id;
}

export async function fetchMe(): Promise<CustomerMe | null> {
  try {
    const { data } = await apiClient.get<CustomerMe>("/customers/me");
    return data;
  } catch {
    return null;
  }
}

export async function sendCode(storefrontId: string, email: string) {
  await apiClient.post("/customers/send-code", { storefront_id: storefrontId, email });
}

export async function verifyCode(input: {
  storefrontId: string;
  email: string;
  code: string;
  rememberMe: boolean;
  createPlatformAccount: boolean;
}): Promise<CustomerMe> {
  const { data } = await apiClient.post<CustomerMe>("/customers/verify-code", {
    storefront_id: input.storefrontId,
    email: input.email,
    code: input.code,
    remember_me: input.rememberMe,
    create_platform_account: input.createPlatformAccount,
  });
  return data;
}

export async function logout() {
  await apiClient.post("/customers/logout");
}

export async function fetchCart(storefrontId: string): Promise<CartOut> {
  const { data } = await apiClient.get<CartOut>("/carts", {
    params: { storefront_id: storefrontId },
  });
  return data;
}

export async function addCartItem(
  storefrontId: string,
  input: { product_id: string; variant_id?: string | null; quantity?: number },
): Promise<CartOut> {
  const { data } = await apiClient.post<CartOut>("/carts/items", input, {
    params: { storefront_id: storefrontId },
  });
  return data;
}

export async function updateCartItem(
  storefrontId: string,
  itemId: string,
  quantity: number,
): Promise<CartOut> {
  const { data } = await apiClient.patch<CartOut>(`/carts/items/${itemId}`, { quantity }, {
    params: { storefront_id: storefrontId },
  });
  return data;
}

export async function removeCartItem(
  storefrontId: string,
  itemId: string,
): Promise<CartOut> {
  const { data } = await apiClient.delete<CartOut>(`/carts/items/${itemId}`, {
    params: { storefront_id: storefrontId },
  });
  return data;
}

export async function clearCart(storefrontId: string): Promise<CartOut> {
  const { data } = await apiClient.delete<CartOut>("/carts", {
    params: { storefront_id: storefrontId },
  });
  return data;
}

export async function checkoutOrder(
  storefrontId: string,
  guest?: { email: string; name?: string },
  discountCode?: string,
): Promise<CheckoutResult> {
  const { data } = await apiClient.post<CheckoutResult>(
    "/orders/checkout",
    guest ?? null,
    {
      params: {
        storefront_id: storefrontId,
        discount_code: discountCode?.trim() || undefined,
      },
    },
  );
  return data;
}

export async function verifyOrder(reference: string) {
  const { data } = await apiClient.post("/orders/verify", { reference });
  return data;
}

export async function fetchOrders(storefrontId: string): Promise<OrderOut[]> {
  const { data } = await apiClient.get<OrderOut[]>("/orders", {
    params: { storefront_id: storefrontId },
  });
  return data;
}

export async function fetchAllOrders(): Promise<OrderOut[]> {
  const { data } = await apiClient.get<OrderOut[]>("/orders/all");
  return data;
}
export async function subscribeToMailingList(input: {
  storefrontId: string;
  email: string;
  firstName?: string;
  lastName?: string;
  source?: string;
}) {
  const { data } = await apiClient.post("/mailing/subscribe", {
    storefront_id: input.storefrontId,
    email: input.email,
    first_name: input.firstName,
    last_name: input.lastName,
    source: input.source ?? "newsletter",
  });
  return data;
}

export async function trackAnalyticsEvent(input: {
  storefrontId: string;
  eventType: string;
  productId?: string | null;
  sessionId?: string;
  metadata?: Record<string, unknown>;
}) {
  await apiClient.post("/analytics/events", {
    storefront_id: input.storefrontId,
    event_type: input.eventType,
    product_id: input.productId ?? undefined,
    session_id: input.sessionId,
    metadata: input.metadata ?? {},
  });
}

export async function validateDiscount(input: {
  storefrontId: string;
  code: string;
  subtotal: number;
}) {
  const { data } = await apiClient.post<{
    valid: boolean;
    code: string;
    discount_type: string;
    discount_amount: number;
    total: number;
    message: string;
    kind: string;
  }>("/promotions/validate", {
    storefront_id: input.storefrontId,
    code: input.code,
    subtotal: input.subtotal,
  });
  return data;
}

export async function fetchRecommendations(input: {
  storefrontId: string;
  productId: string;
  limit?: number;
}) {
  const { data } = await apiClient.get<
    Array<{
      product_id: string;
      product_name: string;
      main_image_url?: string | null;
      base_price?: number | null;
      product_type?: string;
      score: number;
      basis: string;
    }>
  >(`/analytics/public/recommendations/${input.productId}`, {
    params: { storefront_id: input.storefrontId, limit: input.limit ?? 8 },
  });
  return data;
}
