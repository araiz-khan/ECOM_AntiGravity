import { CheckCircle2, Circle, XCircle } from "lucide-react";
import type { OrderStatus, OrderStatusHistoryEntry } from "@/types";

const STANDARD_FLOW: OrderStatus[] = [
  "Pending",
  "Confirmed",
  "Processing",
  "Shipped",
  "Out for delivery",
  "Delivered",
];

const TERMINAL_EXCEPTIONS: OrderStatus[] = ["Cancelled", "Returned", "Refunded"];

export function OrderTimeline({
  currentStatus,
  history,
}: {
  currentStatus: OrderStatus;
  history: OrderStatusHistoryEntry[];
}) {
  const isException = TERMINAL_EXCEPTIONS.includes(currentStatus);
  const currentIndex = STANDARD_FLOW.indexOf(currentStatus);

  const findEntry = (status: OrderStatus) =>
    [...(history || [])].reverse().find((h) => h.status === status);

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        {STANDARD_FLOW.map((step, idx) => {
          const entry = findEntry(step);
          const completed = !isException ? idx <= currentIndex : Boolean(entry);
          const isCurrent = !isException && step === currentStatus;

          return (
            <div key={step} className="flex items-start gap-3">
              <div className="mt-0.5">
                {completed ? (
                  <CheckCircle2
                    className={`h-5 w-5 ${
                      isCurrent ? "text-zinc-900" : "text-emerald-600"
                    }`}
                  />
                ) : (
                  <Circle className="h-5 w-5 text-zinc-300" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p
                    className={`text-sm font-medium ${
                      completed ? "text-zinc-900" : "text-zinc-400"
                    }`}
                  >
                    {step}
                  </p>
                  {entry?.timestamp && (
                    <span className="text-xs text-zinc-500">
                      {new Date(entry.timestamp).toLocaleString("en-PK", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </span>
                  )}
                </div>
                {entry?.note && (
                  <p className="mt-0.5 text-xs text-zinc-500">{entry.note}</p>
                )}
              </div>
            </div>
          );
        })}

        {isException && (
          <div className="flex items-start gap-3 rounded-lg border border-rose-200 bg-rose-50 p-3">
            <XCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-rose-900">{currentStatus}</p>
                {findEntry(currentStatus)?.timestamp && (
                  <span className="text-xs text-rose-700">
                    {new Date(findEntry(currentStatus)!.timestamp).toLocaleString("en-PK", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </span>
                )}
              </div>
              {findEntry(currentStatus)?.note && (
                <p className="mt-0.5 text-xs text-rose-700">
                  {findEntry(currentStatus)!.note}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
