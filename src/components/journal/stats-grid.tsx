import { Percent, Scale, Target, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { StatCard } from "@/components/dashboard/stat-card";
import type { JournalStats } from "@/lib/journal/stats";

/**
 * Headline journal metrics.
 *
 * Profit factor and expectancy sit next to win rate on purpose — a win rate
 * shown alone is the single most misread number in trading, because it says
 * nothing about whether the wins are bigger than the losses.
 */
export function StatsGrid({
  stats,
  equity,
}: {
  stats: JournalStats;
  equity: number[];
}) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6 lg:gap-4">
      <StatCard
        label="Net P&L"
        value={stats.netPnl}
        format="signed-currency"
        icon={Wallet}
        accent="signed"
        trend={equity.length > 1 ? equity : undefined}
      />
      <StatCard
        label="Win rate"
        value={stats.winRate}
        format="percent"
        icon={Target}
        deltaLabel=""
      />
      <StatCard
        label="Profit factor"
        value={stats.profitFactor ?? 0}
        format="ratio"
        icon={Scale}
      />
      <StatCard
        label="Expectancy"
        value={stats.expectancy}
        format="signed-currency"
        icon={Percent}
        accent="signed"
      />
      <StatCard
        label="Best trade"
        value={stats.bestTrade}
        format="signed-currency"
        icon={TrendingUp}
      />
      <StatCard
        label="Max drawdown"
        value={-stats.maxDrawdown}
        format="signed-currency"
        icon={TrendingDown}
        accent="signed"
      />
    </div>
  );
}
