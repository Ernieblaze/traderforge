"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { BarChart3, Boxes, LineChart, Layers, Activity } from "lucide-react";
import { TIMEFRAMES, type Timeframe } from "@/lib/analysis/types";
import { useChartStore, type Overlay } from "@/stores/chart-store";
import { cn } from "@/lib/utils";

const OVERLAY_META: {
  key: Overlay;
  label: string;
  icon: typeof LineChart;
}[] = [
  { key: "ema", label: "EMA", icon: LineChart },
  { key: "fvg", label: "FVG", icon: Layers },
  { key: "orderBlocks", label: "Order blocks", icon: Boxes },
  { key: "volume", label: "Volume", icon: BarChart3 },
];

/**
 * Timeframe + overlay controls.
 *
 * Timeframe lives in the URL rather than only in the store: candles are fetched
 * on the server, so changing timeframe has to be a navigation. The store still
 * holds it so the choice persists across symbols. Overlay toggles are pure
 * client state — no refetch needed, so they never touch the URL.
 */
export function ChartToolbar({ symbol }: { symbol: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const timeframe = useChartStore((s) => s.timeframe);
  const setTimeframe = useChartStore((s) => s.setTimeframe);
  const overlays = useChartStore((s) => s.overlays);
  const toggleOverlay = useChartStore((s) => s.toggleOverlay);

  // The URL is the source of truth for what was actually fetched; the store is
  // the remembered preference for the next symbol the user opens.
  const active = (searchParams.get("tf") as Timeframe) ?? timeframe;

  function selectTimeframe(next: Timeframe) {
    setTimeframe(next);
    router.push(`/markets/${symbol}?tf=${next}`, { scroll: false });
  }

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-border-subtle px-4 py-2.5">
      <div className="flex items-center gap-0.5 rounded-lg bg-elevated p-0.5">
        {TIMEFRAMES.map((tf) => (
          <button
            key={tf}
            type="button"
            onClick={() => selectTimeframe(tf)}
            aria-pressed={active === tf}
            className={cn(
              "rounded-md px-2.5 py-1 font-mono text-xs font-medium transition-colors",
              active === tf
                ? "bg-canvas text-ink shadow-sm"
                : "text-ink-faint hover:text-ink-muted",
            )}
          >
            {tf}
          </button>
        ))}
      </div>

      <div className="ml-auto flex flex-wrap items-center gap-1.5">
        {OVERLAY_META.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => toggleOverlay(key)}
            aria-pressed={overlays[key]}
            className={cn(
              "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium ring-1 transition-colors",
              overlays[key]
                ? "bg-gain-soft text-gain ring-gain/30"
                : "text-ink-faint ring-border-subtle hover:text-ink-muted hover:ring-border-strong",
            )}
          >
            <Icon className="size-3.5" />
            {label}
          </button>
        ))}
        <span className="hidden items-center gap-1 pl-1 text-[11px] text-ink-faint sm:flex">
          <Activity className="size-3" />
          Overlays are local to you
        </span>
      </div>
    </div>
  );
}
