import { ArrowDownRight, ArrowUpRight, type LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { Sparkline } from "@/components/ui/sparkline";
import {
  directionTextClass,
  formatPercent,
  type NumberFormatKind,
} from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Headline metric tile.
 *
 * The number counts up on mount and the sparkline gives it context, so the row
 * reads as a live instrument panel rather than four static labels. Entrance
 * timing is owned by the parent `<Stagger>` — this component never sets its own
 * delay, which is what keeps the cascade even.
 */
export function StatCard({
  label,
  value,
  format,
  delta,
  deltaLabel = "vs. last month",
  icon: Icon,
  trend,
  accent = "default",
}: {
  label: string;
  /** Raw number so it can be animated; formatting happens per frame. */
  value: number;
  format: NumberFormatKind;
  /** Percent change; omit for figures with no direction (e.g. open risk). */
  delta?: number;
  deltaLabel?: string;
  icon: LucideIcon;
  trend?: number[];
  /** `signed` colors the headline figure by direction — use for P&L. */
  accent?: "default" | "signed";
}) {
  const Arrow = delta !== undefined && delta < 0 ? ArrowDownRight : ArrowUpRight;

  return (
    <Card interactive className="group relative p-5">
      <div className="flex items-start gap-2 text-ink-muted">
        <Icon className="size-4 shrink-0" />
        <span className="text-xs font-medium uppercase tracking-[0.1em]">
          {label}
        </span>

        {trend && (
          <span className="ml-auto -mr-1 -mt-1 opacity-60 transition-opacity duration-300 group-hover:opacity-100">
            <Sparkline data={trend} width={64} height={24} />
          </span>
        )}
      </div>

      <p
        className={cn(
          "mt-3 font-mono text-xl font-semibold tracking-tight tabular sm:text-2xl",
          accent === "signed" && directionTextClass(value),
        )}
      >
        <AnimatedNumber value={value} format={format} />
      </p>

      {delta !== undefined && (
        <p
          className={cn(
            "mt-1.5 flex flex-wrap items-center gap-x-1 text-xs font-medium",
            directionTextClass(delta),
          )}
        >
          <Arrow className="size-3.5" />
          {formatPercent(delta)}
          <span className="text-ink-faint">{deltaLabel}</span>
        </p>
      )}
    </Card>
  );
}
