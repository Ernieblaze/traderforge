import type { Metadata } from "next";
import Link from "next/link";
import { Plus, NotebookPen } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Stagger, StaggerItem } from "@/components/ui/motion";
import { StatsGrid } from "@/components/journal/stats-grid";
import { InsightsPanel } from "@/components/journal/insights-panel";
import { TradeList } from "@/components/journal/trade-list";
import { listTrades } from "@/lib/journal/queries";
import { analyzeJournal } from "@/lib/journal/insights";
import { equityCurve, groupPerformance, bySetup } from "@/lib/journal/stats";
import { generateNarrative, isAiInsightsEnabled } from "@/lib/journal/ai";
import { formatSignedCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { directionTextClass } from "@/lib/format";

export const metadata: Metadata = { title: "Journal" };

export default async function JournalPage() {
  const trades = await listTrades();

  // Deterministic analysis first — it is the source of every number on the
  // page. The narrative is layered on top and is allowed to be absent.
  const report = analyzeJournal(trades);
  const narrative = isAiInsightsEnabled
    ? await generateNarrative(report, trades)
    : null;

  const setups = groupPerformance(trades, bySetup);

  return (
    <div className="mx-auto w-full max-w-7xl">
      <Stagger className="flex flex-col gap-5">
        <StaggerItem className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">
              Trade journal
            </h2>
            <p className="text-sm text-ink-muted">{report.headline}</p>
          </div>
          <Button asChild variant="primary" size="sm">
            <Link href="/journal/new">
              <Plus />
              Log a trade
            </Link>
          </Button>
        </StaggerItem>

        <StaggerItem>
          <StatsGrid stats={report.stats} equity={equityCurve(trades)} />
        </StaggerItem>

        <StaggerItem className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
          <InsightsPanel report={report} narrative={narrative} />

          <Card className="flex h-full flex-col">
            <CardHeader
              title="By setup"
              hint="Expectancy per trade is what compounds"
            />
            {setups.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-ink-faint">
                Tag your trades with a setup to see which ones pay.
              </p>
            ) : (
              <ul className="divide-y divide-border-subtle">
                {setups.map((setup) => (
                  <li
                    key={setup.key}
                    className="flex items-center gap-3 px-5 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {setup.key}
                      </p>
                      <p className="text-[11px] text-ink-faint">
                        {setup.trades} trades · {setup.winRate.toFixed(0)}% win
                      </p>
                    </div>
                    <div className="ml-auto text-right">
                      <p
                        className={cn(
                          "font-mono text-sm tabular",
                          directionTextClass(setup.netPnl),
                        )}
                      >
                        {formatSignedCurrency(setup.netPnl)}
                      </p>
                      <p className="font-mono text-[11px] text-ink-faint tabular">
                        {formatSignedCurrency(setup.expectancy)}/trade
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </StaggerItem>

        <StaggerItem>
          <Card>
            <CardHeader
              title="All trades"
              icon={NotebookPen}
              hint={`${report.stats.closedTrades} closed · ${report.stats.openTrades} open`}
            />
            <TradeList trades={trades} />
          </Card>
        </StaggerItem>
      </Stagger>
    </div>
  );
}
