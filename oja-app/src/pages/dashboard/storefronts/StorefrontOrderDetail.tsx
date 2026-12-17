import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Label,
  Separator,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Textarea,
  toast,
} from "@oja/ui";
import {
  ArrowLeft,
  BadgeCheck,
  CalendarDays,
  ChevronRight,
  Clipboard,
  CreditCard,
  Mail,
  Ban,
  ReceiptText,
  User,
} from "lucide-react";
import { fetchStorefrontOrder } from "@/api/orders/fetchStorefrontOrder";
import { updateOrderStatus } from "@/api/orders/updateOrderStatus";
import type { OrderStatus } from "@/types/order";
import { ORDER_STATUSES, ORDER_STATUS_LABELS } from "@/types/order";
import { OrderStatusBadge } from "@/components/orders/OrderStatusBadge";
import { StatusStepper } from "@/components/orders/StatusStepper";
import {
  formatMoney,
  formatOrderDate,
  formatOrderTime,
  isTerminal,
  nextStatus,
} from "@/components/orders/orderStatus";
import { usePermissions } from "@/hooks/usePermissions";
import { FadeUp } from "@oja/motion-design";

type StatusUpdate = {
  status: OrderStatus;
  note?: string;
};

export default function StorefrontOrderDetail() {
  const { storeId, orderId } = useParams<{ storeId: string; orderId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can } = usePermissions();
  const canUpdate = can("orders:update");

  const orderQuery = useQuery({
    queryKey: ["storefront-order", orderId!],
    queryFn: fetchStorefrontOrder,
    enabled: !!orderId,
  });
  const order = orderQuery.data;

  const [selectedStatus, setSelectedStatus] = useState<OrderStatus | null>(null);
  const [noteDraft, setNoteDraft] = useState<string | null>(null);

  const updateMutation = useMutation({
    mutationFn: ({ status, note }: StatusUpdate) =>
      updateOrderStatus(orderId!, { status, note }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["storefront-order", orderId!] });
      queryClient.invalidateQueries({ queryKey: ["storefront-orders"] });
      if (selectedStatus !== null) setSelectedStatus(null);
      setNoteDraft(null);
      toast.success("Order updated", {
        description: "The customer will be notified by email.",
      });
    },
    onError: (err) =>
      toast.error("Could not update the order", { description: err.message }),
  });

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied to clipboard`);
    } catch {
      toast.error("Could not copy to clipboard");
    }
  };

  if (orderQuery.isLoading) {
    return <DetailSkeleton />;
  }

  if (orderQuery.isError || !order) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-red-500">
          {orderQuery.isError ? (orderQuery.error as Error).message : "Order not found"}
        </p>
        <Button
          variant="outline"
          onClick={() => navigate(`/storefronts/${storeId}/orders`)}
          className="mt-4 hover:cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to Orders
        </Button>
      </div>
    );
  }

  const statusLocked = !canUpdate || isTerminal(order.status);
  const displayedStatus = selectedStatus ?? order.status;
  const displayedNote = noteDraft ?? order.note ?? "";
  const isDirty =
    displayedStatus !== order.status || displayedNote !== (order.note || "");
  const next = nextStatus(order.status);
  const canFinish = canUpdate && order.status === "processing";
  const canCancel = canUpdate && !isTerminal(order.status);

  const handleQuickAdvance = (status: OrderStatus) => {
    if (status === order.status) return;
    updateMutation.mutate({ status, note: noteDraft ?? order.note ?? undefined });
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <FadeUp>
        <nav className="mb-4 flex items-center gap-1.5 text-sm text-gray-500">
          <button
            onClick={() => navigate("/storefronts")}
            className="transition-colors hover:text-gray-900"
          >
            Storefronts
          </button>
          <ChevronRight className="h-3.5 w-3.5 text-gray-300" />
          <button
            onClick={() => navigate(`/storefronts/${storeId}/orders`)}
            className="transition-colors hover:text-gray-900"
          >
            Orders
          </button>
          <ChevronRight className="h-3.5 w-3.5 text-gray-300" />
          <span className="font-medium text-gray-900">{order.order_number}</span>
        </nav>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="font-mono text-2xl font-bold tracking-tight">
                {order.order_number}
              </h1>
              <button
                onClick={() => copyText(order.order_number, "Order number")}
                className="rounded-md p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 hover:cursor-pointer"
                title="Copy order number"
                aria-label="Copy order number"
              >
                <Clipboard className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-gray-500">
              <CalendarDays className="h-4 w-4" />
              {formatOrderDate(order.created_at)} at {formatOrderTime(order.created_at)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <OrderStatusBadge status={order.status} title />
            {next && !statusLocked && (
              <Button
                size="sm"
                onClick={() => handleQuickAdvance(next)}
                loading={updateMutation.isPending}
                className="hover:cursor-pointer"
              >
                Advance to {ORDER_STATUS_LABELS[next]}
              </Button>
            )}
            {canCancel && (
              <CancelOrderDialog
                orderNumber={order.order_number}
                onConfirm={() =>
                  updateMutation.mutate({
                    status: "cancelled",
                    note: noteDraft || order.note || undefined,
                  })
                }
              />
            )}
          </div>
        </div>
      </FadeUp>

      {/* Fulfilment progress */}
      <FadeUp delay={0.05}>
        <Card className="ring-1 ring-black/5 shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Fulfilment progress</CardTitle>
              {canFinish && (
                <Button
                  size="sm"
                  onClick={() => handleQuickAdvance("completed")}
                  loading={updateMutation.isPending}
                  className="hover:cursor-pointer"
                >
                  <BadgeCheck className="h-4 w-4" />
                  Mark completed
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <StatusStepper
              status={order.status}
              readonly={statusLocked}
              onSelect={handleQuickAdvance}
            />
          </CardContent>
        </Card>
      </FadeUp>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Left: items + totals */}
        <div className="space-y-6 lg:col-span-3">
          <FadeUp delay={0.1}>
            <Card className="ring-1 ring-black/5 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Items</CardTitle>
                <CardDescription>
                  {order.items.length}{" "}
                  {order.items.length === 1 ? "item" : "items"} in this order
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <ul className="divide-y">
                  {order.items.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center gap-4 px-6 py-4"
                    >
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-gray-50 text-gray-400">
                        <ReceiptText className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-gray-800">
                          {item.product_name}
                        </p>
                        <p className="truncate text-xs text-gray-500">
                          {item.variant_label || "Default variant"} · Qty {item.quantity}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-medium text-gray-800">
                          {formatMoney(item.subtotal, order.currency)}
                        </p>
                        <p className="text-xs text-gray-400">
                          {formatMoney(item.unit_price, order.currency)} each
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="space-y-1.5 border-t bg-gray-50/60 px-6 py-4 text-sm">
                  <div className="flex justify-between text-gray-600">
                    <span>Subtotal</span>
                    <span>{formatMoney(order.subtotal, order.currency)}</span>
                  </div>
                  <div className="flex justify-between text-gray-600">
                    <span>Shipping</span>
                    <span>{formatMoney(order.shipping_fee, order.currency)}</span>
                  </div>
                  {(Number(order.discount_amount) > 0 ||
                    Boolean(order.discount_code) ||
                    Boolean(order.referral_code)) && (
                    <div className="flex justify-between text-emerald-600">
                      <span>
                        {order.discount_type === "referral" || order.referral_code
                          ? "Referral"
                          : "Coupon"}
                        {order.discount_code || order.referral_code
                          ? ` (${order.discount_code || order.referral_code})`
                          : ""}
                      </span>
                      <span>-{formatMoney(order.discount_amount, order.currency)}</span>
                    </div>
                  )}
                  <Separator className="my-2" />
                  <div className="flex justify-between text-base font-semibold text-gray-900">
                    <span>Total</span>
                    <span>{formatMoney(order.total, order.currency)}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </FadeUp>
        </div>

        {/* Right: status & note + customer */}
        <div className="space-y-6 lg:col-span-2">
          <FadeUp delay={0.15}>
            <Card className="ring-1 ring-black/5 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Update status</CardTitle>
                <CardDescription>
                  {statusLocked
                    ? "This order is in a final state and can no longer be changed."
                    : "Changing the status notifies the customer by email."}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="status">Status</Label>
                  <Select
                    value={displayedStatus}
                    onValueChange={(v) => setSelectedStatus(v as OrderStatus)}
                    disabled={statusLocked || updateMutation.isPending}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-white">
                      {ORDER_STATUSES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {ORDER_STATUS_LABELS[s]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="note">Note (optional)</Label>
                  <Textarea
                    id="note"
                    value={displayedNote}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    rows={3}
                    placeholder="Shown to the customer in the status email"
                    disabled={statusLocked || updateMutation.isPending}
                  />
                </div>

                <Button
                  className="w-full hover:cursor-pointer"
                  onClick={() =>
                    updateMutation.mutate({
                      status: displayedStatus,
                      note: displayedNote,
                    })
                  }
                  loading={updateMutation.isPending}
                  disabled={!canUpdate || !isDirty}
                >
                  Save changes
                </Button>
              </CardContent>
            </Card>
          </FadeUp>

          <FadeUp delay={0.2}>
            <Card className="ring-1 ring-black/5 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Customer &amp; payment</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-gray-500">
                    <User className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-medium text-gray-800">
                      {order.customer_name || "Guest"}
                    </p>
                    {order.customer_email && (
                      <a
                        href={`mailto:${order.customer_email}`}
                        className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
                      >
                        <Mail className="h-3 w-3" />
                        {order.customer_email}
                      </a>
                    )}
                  </div>
                </div>
                <Separator />
                <dl className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <dt className="flex items-center gap-1.5 text-gray-500">
                      <CreditCard className="h-4 w-4" /> Payment
                    </dt>
                    <dd>
                      {order.payment_gateway ? (
                        <span className="font-medium uppercase">
                          {order.payment_gateway}
                        </span>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-gray-500">Reference</dt>
                    <dd className="flex min-w-0 items-center gap-1">
                      <span className="truncate font-mono text-xs">
                        {order.payment_reference || "—"}
                      </span>
                      {order.payment_reference && (
                        <button
                          onClick={() =>
                            copyText(order.payment_reference!, "Payment reference")
                          }
                          className="rounded p-1 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 hover:cursor-pointer"
                          title="Copy payment reference"
                          aria-label="Copy payment reference"
                        >
                          <Clipboard className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-gray-500">Attached note</dt>
                    <dd className="max-w-[55%] truncate text-gray-700">
                      {order.note || <span className="text-gray-400">None</span>}
                    </dd>
                  </div>
                </dl>
              </CardContent>
            </Card>
          </FadeUp>
        </div>
      </div>
    </div>
  );
}

function CancelOrderDialog({
  orderNumber,
  onConfirm,
}: {
  orderNumber: string;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button size="sm" variant="outline" className="hover:cursor-pointer">
          <Ban className="h-4 w-4 text-red-600" />
          <span className="text-red-600">Cancel order</span>
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Cancel order {orderNumber}?</AlertDialogTitle>
          <AlertDialogDescription>
            This sends a cancellation notice to the customer and the order
            cannot be changed afterwards. This action cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep order</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm} className="bg-red-600 hover:bg-red-700">
            Cancel order
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function DetailSkeleton() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <Skeleton className="h-8 w-56" />
      <div className="flex items-center gap-3">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-8 w-16" />
      </div>
      <Skeleton className="h-32 w-full rounded-xl" />
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
        <div className="space-y-6 lg:col-span-2">
          <Skeleton className="h-64 w-full rounded-xl" />
          <Skeleton className="h-48 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}