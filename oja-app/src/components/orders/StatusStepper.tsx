import { Fragment } from "react";
import { cn } from "@oja/ui";
import { Check } from "lucide-react";
import type { OrderStatus } from "@/types/order";
import { ORDER_STATUS_LABELS } from "@/types/order";
import { isTerminal, STATUS_FLOW, STATUS_META, statusStepIndex } from "./orderStatus";

export function StatusStepper({
  status,
  readonly,
  onSelect,
}: {
  status: OrderStatus;
  readonly?: boolean;
  onSelect?: (status: OrderStatus) => void;
}) {
  const currentIdx = statusStepIndex(status);
  const inFlow = currentIdx >= 0;
  const terminal = isTerminal(status) && status !== "completed";

  return (
    <div className="w-full">
      <div className="flex items-center">
        {STATUS_FLOW.map((s, i) => {
          const isDone = inFlow && i < currentIdx;
          const isCurrent = inFlow && i === currentIdx;
          const clickable = !readonly && inFlow && !isCurrent && !!onSelect;

          return (
            <Fragment key={s}>
              {i > 0 && (
                <div
                  className={cn(
                    "mx-1 h-0.5 flex-1 rounded-full",
                    inFlow && i <= currentIdx ? "bg-emerald-400" : "bg-gray-200",
                  )}
                />
              )}
              <button
                type="button"
                onClick={() => clickable && onSelect?.(s)}
                disabled={!clickable}
                aria-current={isCurrent ? "step" : undefined}
                className={cn(
                  "flex flex-col items-center gap-1.5 px-1",
                  clickable && "cursor-pointer",
                )}
              >
                <span
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-full border-2 text-sm font-semibold transition-all",
                    isDone && "border-emerald-500 bg-emerald-500 text-white",
                    isCurrent &&
                      "border-primary bg-white text-primary ring-4 ring-primary/15",
                    inFlow && !isDone && !isCurrent && "border-gray-200 bg-white text-gray-400",
                    !inFlow && !terminal && "border-gray-300 bg-white text-gray-400",
                    clickable && "border-gray-200 text-gray-400 hover:border-primary hover:text-primary",
                  )}
                >
                  {isDone ? <Check className="h-4 w-4" /> : <span>{i + 1}</span>}
                </span>
                <span
                  className={cn(
                    "text-xs font-medium",
                    isCurrent ? "text-primary" : "text-gray-500",
                  )}
                >
                  {ORDER_STATUS_LABELS[s]}
                </span>
              </button>
            </Fragment>
          );
        })}
      </div>

      <p className="mt-3 text-center text-xs text-gray-500">
        {terminal ? (
          <span className="font-medium">
            This order was {status === "cancelled" ? "cancelled" : "marked as failed"} and can no longer be changed.
          </span>
        ) : (
          STATUS_META[status]?.description
        )}
      </p>
    </div>
  );
}