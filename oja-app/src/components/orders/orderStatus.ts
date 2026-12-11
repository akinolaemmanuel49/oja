import type { OrderStatus } from "@/types/order";

export const STATUS_FLOW: OrderStatus[] = [
  "pending",
  "paid",
  "processing",
  "completed",
];

export const TERMINAL_STATUSES: OrderStatus[] = [
  "completed",
  "cancelled",
  "failed",
];

export const STATUS_META: Record<OrderStatus, { dot: string; description: string }> = {
  pending: {
    dot: "bg-amber-400",
    description: "Awaiting payment. Order has been placed but not paid for.",
  },
  paid: {
    dot: "bg-blue-500",
    description: "Payment received. Fulfilment has not started.",
  },
  processing: {
    dot: "bg-indigo-500",
    description: "Payment received and the order is being prepared.",
  },
  completed: {
    dot: "bg-emerald-500",
    description: "Fulfilled. This is a final state.",
  },
  cancelled: {
    dot: "bg-gray-400",
    description: "Cancelled. This is a final state.",
  },
  failed: {
    dot: "bg-red-500",
    description: "Payment failed. This is a final state.",
  },
};

export const STATUS_BADGE_VARIANT: Record<
  OrderStatus,
  "default" | "secondary" | "destructive" | "outline" | "success" | "warning"
> = {
  pending: "warning",
  paid: "default",
  processing: "secondary",
  completed: "success",
  cancelled: "outline",
  failed: "destructive",
};

export function isTerminal(status: OrderStatus): boolean {
  return TERMINAL_STATUSES.includes(status);
}

export function nextStatus(status: OrderStatus): OrderStatus | null {
  const idx = STATUS_FLOW.indexOf(status);
  if (idx === -1 || idx >= STATUS_FLOW.length - 1) return null;
  return STATUS_FLOW[idx + 1];
}

export function statusStepIndex(status: OrderStatus): number {
  const idx = STATUS_FLOW.indexOf(status);
  return idx === -1 ? -1 : idx;
}

export function formatOrderDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatOrderTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatMoney(amount: number, currency: string): string {
  return `${currency} ${amount.toLocaleString()}`;
}