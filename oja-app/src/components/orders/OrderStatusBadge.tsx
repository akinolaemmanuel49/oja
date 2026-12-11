import { cn } from "@oja/ui";
import { Badge } from "@oja/ui";
import type { OrderStatus } from "@/types/order";
import { ORDER_STATUS_LABELS } from "@/types/order";
import { STATUS_BADGE_VARIANT, STATUS_META } from "./orderStatus";

export function OrderStatusBadge({
  status,
  className,
  title,
}: {
  status: OrderStatus;
  className?: string;
  title?: boolean;
}) {
  const meta = STATUS_META[status];
  return (
    <Badge
      variant={STATUS_BADGE_VARIANT[status]}
      title={title ? meta.description : undefined}
      className={cn("gap-1.5 whitespace-nowrap", className)}
    >
      <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", meta.dot)} />
      {ORDER_STATUS_LABELS[status]}
    </Badge>
  );
}