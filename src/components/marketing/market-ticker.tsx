import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Scrolling live-market strip.
 *
 * Nothing sells "this is a trading platform" like a moving ticker. The row is
 * rendered twice back-to-back and translated -50% on a loop (the `ticker`
 * keyframe), so it scrolls seamlessly forever with no JS and no seam.
 *
 * Prices are static marketing figures — this is decoration, not a live feed.
 */
const QUOTES = [
  { symbol: "BTC", price: "68,910", change: 2.4 },
  { symbol: "ETH", price: "3,412", change: 3.2 },
  { symbol: "NVDA", price: "134.62", change: 1.8 },
  { symbol: "AAPL", price: "231.88", change: -0.6 },
  { symbol: "TSLA", price: "274.05", change: -1.4 },
  { symbol: "SPY", price: "604.18", change: 0.6 },
  { symbol: "MSFT", price: "416.72", change: 0.9 },
  { symbol: "AMD", price: "168.02", change: -1.1 },
  { symbol: "META", price: "596.31", change: 1.3 },
  { symbol: "GOLD", price: "2,688", change: 0.2 },
];

export function MarketTicker() {
  return (
    <div className="relative overflow-hidden border-y border-border-subtle bg-surface/40 py-3 backdrop-blur-sm">
      {/* Fade the strip into the page at both edges. */}
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-24 bg-gradient-to-r from-canvas to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-24 bg-gradient-to-l from-canvas to-transparent" />

      <div className="flex w-max animate-ticker will-change-transform">
        {/* Two copies for a seamless -50% loop. Second is aria-hidden. */}
        <TickerRow />
        <TickerRow ariaHidden />
      </div>
    </div>
  );
}

function TickerRow({ ariaHidden }: { ariaHidden?: boolean }) {
  return (
    <div
      className="flex shrink-0 items-center gap-8 px-4"
      aria-hidden={ariaHidden}
    >
      {QUOTES.map((q) => {
        const up = q.change >= 0;
        const Arrow = up ? ArrowUpRight : ArrowDownRight;
        return (
          <span key={q.symbol} className="flex items-center gap-2 whitespace-nowrap">
            <span className="text-sm font-semibold">{q.symbol}</span>
            <span className="font-mono text-sm text-ink-muted tabular">
              {q.price}
            </span>
            <span
              className={cn(
                "flex items-center gap-0.5 font-mono text-xs tabular",
                up ? "text-gain" : "text-loss",
              )}
            >
              <Arrow className="size-3" />
              {Math.abs(q.change).toFixed(1)}%
            </span>
          </span>
        );
      })}
    </div>
  );
}
