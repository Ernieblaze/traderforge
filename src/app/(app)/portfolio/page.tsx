import type { Metadata } from "next";
import Link from "next/link";
import { Layers, PieChart, TrendingUp, Wallet } from "lucide-react";
import { Card, CardHeader, EmptyState } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Stagger, StaggerItem } from "@/components/ui/motion";
import { StatCard } from "@/components/dashboard/stat-card";
import { Meter } from "@/components/ui/meter";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { listTrades } from "@/lib/journal/queries";
import { getRiskSettings } from "@/lib/risk/queries";
import { summarizeExposure } from "@/lib/risk/calculator";
import { isClosed, type JournalTrade } from "@/lib/journal/types";
import { directionTextClass, formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Portfolio" };

/**
 * Holdings view.
 *
 * Reads the journal's open trades — the same source the risk dashboard uses —
 * so there's one system of record for "what am I currently in", not a separate
 * positions list that would drift. Where /risk answers "how much can this hurt
 * me", /portfolio answers "what am I holding and how is it allocated".
 */
export default async function PortfolioPage() {
  const [trades, settings] = await Promise.all([
    listTrades(),
    getRiskSettings(),
  ]);

  const exposure = summarizeExposure(trades, settings.accountBalance);
  const open = trades.filter((t) => !isClosed(t));

  // Allocation by symbol, largest first — the concentration view.
  const bySymbol = groupBySymbol(open);
  const largest = bySymbol[0]?.notional ?? 0;

  const deployedPercent =
    settings.accountBalance > 0
      ? (exposure.totalNotional / settings.accountBalance) * 100
      : 0;
  const cash = Math.max(settings.accountBalance - exposure.totalNotional, 0);

  return (
    <div className="mx-auto w-full max-w-7xl">
      <Stagger className="flex flex-col gap-5">
        <StaggerItem className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Portfolio</h2>
            <p className="text-sm text-ink-muted">
              What you&apos;re holding right now, and how it&apos;s allocated.
            </p>
          </div>
          <Button asChild variant="secondary" size="sm">
            <Link href="/risk">Risk view</Link>
          </Button>
        </StaggerItem>

        <StaggerItem className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          <StatCard
            label="Deployed"
            value={exposure.totalNotional}
            format="currency"
            icon={TrendingUp}
          />
          <StatCard
            label="Cash"
            value={cash}
            format="currency"
            icon={Wallet}
          />
          <StatCard
            label="Positions"
            value={open.length}
            format="integer"
            icon={Layers}
          />
          <StatCard
            label="In market"
            value={deployedPercent}
            format="percent"
            icon={PieChart}
          />
        </StaggerItem>

        <StaggerItem className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
          <Card className="flex h-full flex-col">
            <CardHeader
              title="Open positions"
              icon={Wallet}
              hint={`${open.length} holding${open.length === 1 ? "" : "s"}`}
            />
            {open.length === 0 ? (
              <EmptyState
                icon={Wallet}
                title="Nothing open"
                description="Trades you log without an exit price show up here as holdings."
                action={
                  <Button asChild size="sm" variant="outline">
                    <Link href="/journal/new">Log a trade</Link>
                  </Button>
                }
              />
            ) : (
              <Table>
                <THead>
                  <TR>
                    <TH>Symbol</TH>
                    <TH numeric className="hidden sm:table-cell">
                      Qty
                    </TH>
                    <TH numeric>Entry</TH>
                    <TH numeric>Value</TH>
                    <TH numeric>Weight</TH>
                  </TR>
                </THead>
                <TBody>
                  {exposure.positions.map((p) => (
                    <TR key={p.tradeId} interactive>
                      <TD>
                        <span className="flex items-center gap-2">
                          <Badge tone={p.side === "long" ? "gain" : "loss"}>
                            {p.side}
                          </Badge>
                          <Link
                            href={`/markets/${p.symbol}`}
                            className="font-medium hover:text-gain"
                          >
                            {p.symbol}
                          </Link>
                        </span>
                      </TD>
                      <TD numeric muted className="hidden sm:table-cell">
                        {open.find((t) => t.id === p.tradeId)?.quantity ?? ""}
                      </TD>
                      <TD numeric muted>
                        {formatCurrency(
                          open.find((t) => t.id === p.tradeId)?.entryPrice ?? 0,
                        )}
                      </TD>
                      <TD numeric>{formatCurrency(p.notional)}</TD>
                      <TD numeric muted>
                        {p.notionalPercent.toFixed(1)}%
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </Card>

          <Card className="flex h-full flex-col">
            <CardHeader
              title="Allocation"
              icon={PieChart}
              hint="By symbol, largest first"
            />
            {bySymbol.length === 0 ? (
              <EmptyState
                icon={PieChart}
                title="No allocation"
                description="Open a position to see how your capital is spread."
              />
            ) : (
              <ul className="flex flex-col gap-3.5 p-5">
                {bySymbol.map((row) => (
                  <li key={row.symbol}>
                    <div className="mb-1.5 flex items-baseline gap-2">
                      <span className="text-sm font-medium">{row.symbol}</span>
                      <span
                        className={cn(
                          "font-mono text-xs tabular",
                          directionTextClass(row.direction === "long" ? 1 : -1),
                        )}
                      >
                        {row.direction}
                      </span>
                      <span className="ml-auto font-mono text-xs tabular">
                        {formatCurrency(row.notional)}
                        <span className="text-ink-faint">
                          {" "}
                          · {row.share.toFixed(0)}%
                        </span>
                      </span>
                    </div>
                    <Meter
                      value={largest > 0 ? (row.notional / largest) * 100 : 0}
                      tone={row.direction === "long" ? "gain" : "loss"}
                      label={`${row.symbol} allocation`}
                    />
                  </li>
                ))}

                {cash > 0 && (
                  <li className="border-t border-border-subtle pt-3">
                    <div className="mb-1.5 flex items-baseline gap-2">
                      <span className="text-sm font-medium text-ink-muted">
                        Cash
                      </span>
                      <span className="ml-auto font-mono text-xs text-ink-muted tabular">
                        {formatCurrency(cash)}
                      </span>
                    </div>
                    <Meter
                      value={
                        settings.accountBalance > 0
                          ? (cash / settings.accountBalance) * 100
                          : 0
                      }
                      tone="info"
                      label="Cash allocation"
                    />
                  </li>
                )}
              </ul>
            )}
          </Card>
        </StaggerItem>

        {exposure.largestPositionPercent > settings.maxPositionPercent && (
          <StaggerItem>
            <p className="rounded-lg bg-warn/10 px-3.5 py-2.5 text-xs text-warn ring-1 ring-inset ring-warn/25">
              Your largest position is{" "}
              {exposure.largestPositionPercent.toFixed(1)}% of the account —
              above your {settings.maxPositionPercent}% concentration limit. See
              the{" "}
              <Link href="/risk" className="underline underline-offset-2">
                risk view
              </Link>{" "}
              for the full picture.
            </p>
          </StaggerItem>
        )}
      </Stagger>
    </div>
  );
}

type SymbolAllocation = {
  symbol: string;
  notional: number;
  share: number;
  direction: "long" | "short";
};

/** Groups open trades by symbol and computes each symbol's share of exposure. */
function groupBySymbol(open: JournalTrade[]): SymbolAllocation[] {
  const map = new Map<string, { notional: number; direction: "long" | "short" }>();

  for (const trade of open) {
    const notional = trade.entryPrice * trade.quantity;
    const existing = map.get(trade.symbol);
    if (existing) existing.notional += notional;
    else map.set(trade.symbol, { notional, direction: trade.side });
  }

  const total = [...map.values()].reduce((sum, v) => sum + v.notional, 0);

  return [...map.entries()]
    .map(([symbol, v]) => ({
      symbol,
      notional: v.notional,
      direction: v.direction,
      share: total > 0 ? (v.notional / total) * 100 : 0,
    }))
    .sort((a, b) => b.notional - a.notional);
}
