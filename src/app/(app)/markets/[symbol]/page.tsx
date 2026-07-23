import type { Metadata } from "next";
import Link from "next/link";
import { BellPlus, CandlestickChart, Layers } from "lucide-react";
import { Card, CardHeader, CardBody, EmptyState } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Stagger, StaggerItem } from "@/components/ui/motion";
import { TradingChart } from "@/components/chart/trading-chart";
import { ChartToolbar } from "@/components/chart/chart-toolbar";
import { fetchCandles } from "@/lib/market/candles";
import { closes, rsi } from "@/lib/analysis/indicators";
import {
  detectFairValueGaps,
  detectOrderBlocks,
} from "@/lib/analysis/structures";
import { TIMEFRAMES, type Timeframe } from "@/lib/analysis/types";
import { directionTextClass, formatCurrency, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

type Props = {
  params: Promise<{ symbol: string }>;
  searchParams: Promise<{ tf?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  // `params` is a Promise in Next 16 and must be awaited.
  const { symbol } = await params;
  return { title: symbol.toUpperCase() };
}

export default async function SymbolPage({ params, searchParams }: Props) {
  const [{ symbol: raw }, { tf }] = await Promise.all([params, searchParams]);
  const symbol = raw.toUpperCase();

  // The URL decides the timeframe so candles can be fetched on the server;
  // the client store only remembers the preference across navigations.
  const timeframe: Timeframe = TIMEFRAMES.includes(tf as Timeframe)
    ? (tf as Timeframe)
    : "1h";

  const candles = await fetchCandles(symbol, timeframe, 300);
  const last = candles.at(-1)!;
  const prev = candles.at(-2) ?? last;
  const changePercent = ((last.close - prev.close) / prev.close) * 100;

  const rsiSeries = rsi(closes(candles), 14);
  const currentRsi = rsiSeries.at(-1);

  const gaps = detectFairValueGaps(candles, { minSizePercent: 0.15 }).filter(
    (g) => !g.filled,
  );
  const blocks = detectOrderBlocks(candles).filter((b) => !b.mitigated);

  return (
    <div className="mx-auto w-full max-w-7xl">
      <Stagger className="flex flex-col gap-4">
        <StaggerItem className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">{symbol}</h2>
            <p className="flex items-baseline gap-2">
              <span className="font-mono text-2xl font-semibold tabular">
                {formatCurrency(last.close)}
              </span>
              <span
                className={cn(
                  "font-mono text-sm tabular",
                  directionTextClass(changePercent),
                )}
              >
                {formatPercent(changePercent)}
              </span>
            </p>
          </div>

          <div className="ml-auto flex items-center gap-2">
            {currentRsi != null && (
              <Badge tone={rsiTone(currentRsi)}>
                RSI {currentRsi.toFixed(0)}
              </Badge>
            )}
            <Button asChild variant="secondary" size="sm">
              <Link href="/alerts">
                <BellPlus />
                Alert on {symbol}
              </Link>
            </Button>
          </div>
        </StaggerItem>

        <StaggerItem>
          <Card>
            <ChartToolbar symbol={symbol} />
            <TradingChart candles={candles} />
          </Card>
        </StaggerItem>

        {/* The structure lists are the text equivalent of the canvas overlays —
            the chart itself is a canvas and carries no readable content. */}
        <StaggerItem className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader
              title="Open fair value gaps"
              icon={Layers}
              hint={`${gaps.length} unfilled`}
            />
            {gaps.length === 0 ? (
              <EmptyState
                icon={Layers}
                title="No unfilled gaps"
                description="Every imbalance on this timeframe has been traded back through."
              />
            ) : (
              <ul className="divide-y divide-border-subtle">
                {gaps.slice(-8).reverse().map((gap) => (
                  <li
                    key={`${gap.index}-${gap.time}`}
                    className="flex items-center gap-3 px-5 py-2.5"
                  >
                    <Badge tone={gap.direction === "bullish" ? "gain" : "loss"}>
                      {gap.direction}
                    </Badge>
                    <span className="font-mono text-xs text-ink-muted tabular">
                      {formatCurrency(gap.bottom)} – {formatCurrency(gap.top)}
                    </span>
                    <span className="ml-auto font-mono text-xs text-ink-faint tabular">
                      {gap.sizePercent.toFixed(2)}%
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader
              title="Unmitigated order blocks"
              icon={CandlestickChart}
              hint={`${blocks.length} zones`}
            />
            {blocks.length === 0 ? (
              <EmptyState
                icon={CandlestickChart}
                title="No unmitigated blocks"
                description="Price has returned into every detected order block."
              />
            ) : (
              <ul className="divide-y divide-border-subtle">
                {blocks.slice(-8).reverse().map((block) => (
                  <li
                    key={`${block.index}-${block.time}`}
                    className="flex items-center gap-3 px-5 py-2.5"
                  >
                    <Badge tone={block.direction === "bullish" ? "gold" : "info"}>
                      {block.direction}
                    </Badge>
                    <span className="font-mono text-xs text-ink-muted tabular">
                      {formatCurrency(block.bottom)} – {formatCurrency(block.top)}
                    </span>
                    <span className="ml-auto font-mono text-xs text-ink-faint tabular">
                      {block.strength.toFixed(1)}× ATR
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </StaggerItem>

        <StaggerItem>
          <Card>
            <CardBody className="text-xs leading-relaxed text-ink-faint">
              Zones are detected by{" "}
              <code className="font-mono">src/lib/analysis/structures.ts</code>,
              the same pure module the alert engine evaluates against — so a
              zone drawn here is exactly the zone an alert fires on. Order-block
              displacement is measured in ATR multiples rather than a fixed
              percentage, so the threshold means the same thing across
              instruments.
            </CardBody>
          </Card>
        </StaggerItem>
      </Stagger>
    </div>
  );
}

function rsiTone(value: number) {
  if (value >= 70) return "loss";
  if (value <= 30) return "gain";
  return "neutral";
}
