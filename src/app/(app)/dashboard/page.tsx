import type { Metadata } from "next";
import Link from "next/link";
import { Activity, PiggyBank, Target, TrendingUp, Wallet } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Stagger, StaggerItem } from "@/components/ui/motion";
import { Greeting } from "@/components/dashboard/greeting";
import { StatCard } from "@/components/dashboard/stat-card";
import { EquityChart } from "@/components/dashboard/equity-chart";
import { PositionsTable } from "@/components/dashboard/positions-table";
import { QuickAlerts } from "@/components/dashboard/quick-alerts";
import { WatchlistPreview } from "@/components/dashboard/watchlist-preview";
import { RiskSummary } from "@/components/dashboard/risk-summary";
import {
  MOCK_ALERTS,
  MOCK_EQUITY,
  MOCK_POSITIONS,
  MOCK_RISK,
  MOCK_WATCHLIST,
} from "@/lib/mock-data";
import { getAppUser } from "@/lib/auth/user";
import { positionPnl, positionValue } from "@/types";
import { formatCurrency, formatPercent } from "@/lib/format";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await getAppUser();

  // TODO: replace with Supabase queries once the schema is migrated.
  const positions = MOCK_POSITIONS;
  const equity = MOCK_EQUITY;

  const exposure = positions.reduce((sum, p) => sum + positionValue(p), 0);
  const openPnl = positions.reduce((sum, p) => sum + positionPnl(p), 0);
  const balance = equity.at(-1)!.equity;
  const monthAgo = equity.at(-30)!.equity;
  const yesterday = equity.at(-2)!.equity;
  const monthChange = ((balance - monthAgo) / monthAgo) * 100;
  const dayPnl = balance - yesterday;

  // Last 14 closes drive the stat-card sparklines.
  const recent = equity.slice(-14).map((p) => p.equity);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-5">
      <Stagger className="flex flex-col gap-5">
        <StaggerItem className="flex flex-wrap items-center justify-between gap-3">
          <Greeting
            name={user?.name ?? "Trader"}
            dayPnl={dayPnl}
            sessionLabel="US session open"
          />
          <div className="flex items-center gap-2">
            <Button asChild variant="secondary" size="sm">
              <Link href="/portfolio">Portfolio</Link>
            </Button>
            <Button asChild variant="primary" size="sm">
              <Link href="/journal/new">Log a trade</Link>
            </Button>
          </div>
        </StaggerItem>

        {/* --- Headline metrics ------------------------------------------- */}
        <StaggerItem className="grid grid-cols-2 gap-3 xl:grid-cols-4 lg:gap-4">
          <StatCard
            label="Equity"
            value={balance}
            format="currency"
            delta={monthChange}
            icon={PiggyBank}
            trend={recent}
          />
          <StatCard
            label="Open P&L"
            value={openPnl}
            format="signed-currency"
            delta={(openPnl / exposure) * 100}
            deltaLabel="on exposure"
            icon={TrendingUp}
            accent="signed"
          />
          <StatCard
            label="Exposure"
            value={exposure}
            format="currency-compact"
            icon={Activity}
          />
          <StatCard
            label="Win rate"
            value={63.4}
            format="percent"
            delta={2.8}
            icon={Target}
          />
        </StaggerItem>

        {/* --- Attention row: alerts + risk, side by side ------------------ */}
        <StaggerItem className="grid gap-4 lg:grid-cols-2">
          <QuickAlerts alerts={MOCK_ALERTS} />
          <RiskSummary risk={MOCK_RISK} />
        </StaggerItem>

        {/* --- Equity curve + watchlist ----------------------------------- */}
        <StaggerItem className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
          <Card>
            <CardHeader
              title="Equity curve"
              hint="Last 90 days"
              action={
                <span className="flex items-baseline gap-2">
                  <span className="font-mono text-sm font-medium tabular">
                    {formatCurrency(balance)}
                  </span>
                  <span className="font-mono text-xs text-gain tabular">
                    {formatPercent(monthChange)}
                  </span>
                </span>
              }
            />
            <EquityChart data={equity} />
          </Card>

          <WatchlistPreview items={MOCK_WATCHLIST} />
        </StaggerItem>

        {/* --- Open positions --------------------------------------------- */}
        <StaggerItem>
          <Card>
            <CardHeader
              title="Open positions"
              icon={Wallet}
              hint={`${positions.length} active`}
              action={
                <Button asChild variant="ghost" size="sm">
                  <Link href="/portfolio">View all</Link>
                </Button>
              }
            />
            <PositionsTable positions={positions} />
          </Card>
        </StaggerItem>
      </Stagger>
    </div>
  );
}
