import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Sparkline } from "@/components/ui/sparkline";
import { Stagger, StaggerItem } from "@/components/ui/motion";
import { DEFAULT_SYMBOLS, fetchCandles, isLiveMarketData } from "@/lib/market/candles";
import { detectFairValueGaps, detectOrderBlocks } from "@/lib/analysis/structures";
import { directionTextClass, formatCurrency, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Markets" };

export default async function MarketsPage() {
  // One fetch per symbol, in parallel. Each card also reports how many
  // unmitigated structures the analysis found, so the grid surfaces where
  // something is actually set up rather than just listing prices.
  const rows = await Promise.all(
    DEFAULT_SYMBOLS.map(async ({ symbol, name }) => {
      const candles = await fetchCandles(symbol, "1h", 200);
      const last = candles.at(-1)!;
      const dayAgo = candles.at(-24) ?? candles[0];

      return {
        symbol,
        name,
        price: last.close,
        changePercent: ((last.close - dayAgo.close) / dayAgo.close) * 100,
        trend: candles.slice(-40).map((c) => c.close),
        openGaps: detectFairValueGaps(candles, { minSizePercent: 0.15 }).filter(
          (g) => !g.filled,
        ).length,
        openBlocks: detectOrderBlocks(candles).filter((b) => !b.mitigated).length,
      };
    }),
  );

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4">
      {!isLiveMarketData && (
        <p className="rounded-lg bg-warn/10 px-3.5 py-2.5 text-xs text-warn ring-1 ring-inset ring-warn/25">
          Showing deterministic sample data. Set{" "}
          <code className="font-mono">MARKET_DATA_BASE_URL</code> and{" "}
          <code className="font-mono">MARKET_DATA_API_KEY</code> to stream live
          candles — every chart, overlay and alert works identically either way.
        </p>
      )}

      <Stagger className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {rows.map((row) => (
          <StaggerItem key={row.symbol}>
            <Link href={`/markets/${row.symbol}`} className="block h-full">
              <Card interactive className="group h-full p-4">
                <div className="flex items-start gap-2">
                  <div>
                    <p className="text-sm font-semibold">{row.symbol}</p>
                    <p className="text-[11px] text-ink-faint">{row.name}</p>
                  </div>
                  <ChevronRight className="ml-auto size-4 text-ink-faint transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-ink-muted" />
                </div>

                <div className="mt-3 flex items-end justify-between gap-2">
                  <div>
                    <p className="font-mono text-lg font-semibold tabular">
                      {formatCurrency(row.price)}
                    </p>
                    <p
                      className={cn(
                        "font-mono text-xs tabular",
                        directionTextClass(row.changePercent),
                      )}
                    >
                      {formatPercent(row.changePercent)}
                      <span className="ml-1 text-ink-faint">24h</span>
                    </p>
                  </div>
                  <Sparkline
                    data={row.trend}
                    direction={row.changePercent >= 0 ? "up" : "down"}
                    width={80}
                    height={30}
                  />
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5 border-t border-border-subtle pt-3">
                  <Badge tone={row.openGaps > 0 ? "gain" : "neutral"}>
                    {row.openGaps} FVG
                  </Badge>
                  <Badge tone={row.openBlocks > 0 ? "gold" : "neutral"}>
                    {row.openBlocks} OB
                  </Badge>
                  <span className="ml-auto self-center text-[10px] uppercase tracking-wider text-ink-faint">
                    unmitigated
                  </span>
                </div>
              </Card>
            </Link>
          </StaggerItem>
        ))}
      </Stagger>
    </div>
  );
}
