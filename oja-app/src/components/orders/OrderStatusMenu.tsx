import {
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@oja/ui";
import { Check, ChevronDown } from "lucide-react";
import { Loader2 } from "lucide-react";
import type { OrderStatus } from "@/types/order";
import { ORDER_STATUSES, ORDER_STATUS_LABELS } from "@/types/order";
import { isTerminal, STATUS_META } from "./orderStatus";

export function OrderStatusMenu({
  status,
  frozen,
  changing,
  onSelect,
}: {
  status: OrderStatus;
  frozen?: boolean;
  changing?: boolean;
  onSelect: (status: OrderStatus) => void;
}) {
  const locked = frozen || changing;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors",
          "hover:bg-gray-100 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          locked && "pointer-events-none opacity-40",
        )}
        aria-label="Change order status"
        title={locked ? isTerminal(status) ? "This order is in a final state" : "Updating..." : "Change status"}
      >
        {changing ? <Loader2 className="h-4 w-4 animate-spin" /> : <ChevronDown className="h-4 w-4" />}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[13rem] bg-white">
        <DropdownMenuLabel>Change status</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {ORDER_STATUSES.map((s) => {
          const active = s === status;
          return (
            <DropdownMenuItem
              key={s}
              onClick={() => onSelect(s)}
              className={cn(active && "bg-accent text-accent-foreground font-medium")}
            >
              <span className={cn("h-2 w-2 shrink-0 rounded-full", STATUS_META[s].dot)} />
              <span className="flex-1 truncate">{ORDER_STATUS_LABELS[s]}</span>
              {active && <Check className="h-4 w-4 shrink-0" />}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}