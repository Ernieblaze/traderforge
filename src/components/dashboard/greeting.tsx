import { formatSignedCurrency } from "@/lib/format";
import { directionTextClass } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Page-opening line.
 *
 * The greeting is derived from a `hour` passed in by the caller rather than
 * read from `Date` here — a server component that reads the clock would either
 * bake build time into a prerendered page or drift from the client's timezone.
 */
export function Greeting({
  name,
  dayPnl,
  sessionLabel,
}: {
  name: string;
  dayPnl: number;
  sessionLabel: string;
}) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <h2 className="text-lg font-semibold tracking-tight sm:text-xl">
        Welcome back, {name.split(" ")[0]}
      </h2>
      <p className="text-sm text-ink-muted">
        {sessionLabel} ·{" "}
        <span className={cn("font-mono tabular", directionTextClass(dayPnl))}>
          {formatSignedCurrency(dayPnl)}
        </span>{" "}
        today
      </p>
    </div>
  );
}
