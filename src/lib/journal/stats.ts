import {
  holdingMinutes,
  isClosed,
  tradePnl,
  tradeR,
  type ClosedTrade,
  type JournalTrade,
} from "@/lib/journal/types";

/**
 * Performance statistics.
 *
 * Pure functions over an array of trades — no I/O, no dates read from the
 * clock. That keeps them testable, and it means the same numbers back the
 * stats grid, the insight engine, and the Claude prompt.
 */

export type JournalStats = {
  totalTrades: number;
  closedTrades: number;
  openTrades: number;
  wins: number;
  losses: number;
  winRate: number;
  netPnl: number;
  grossProfit: number;
  grossLoss: number;
  /** Gross profit / gross loss. Above 1 means the system makes money. */
  profitFactor: number | null;
  averageWin: number;
  averageLoss: number;
  /** Average P&L per trade — the number that actually compounds. */
  expectancy: number;
  /** Average result in R, across trades that had a stop defined. */
  averageR: number | null;
  bestTrade: number;
  worstTrade: number;
  longestWinStreak: number;
  longestLossStreak: number;
  averageHoldMinutes: number;
  /** Largest peak-to-trough drawdown of the cumulative P&L curve. */
  maxDrawdown: number;
};

export type GroupPerformance = {
  key: string;
  trades: number;
  wins: number;
  winRate: number;
  netPnl: number;
  expectancy: number;
};

export function computeStats(trades: JournalTrade[]): JournalStats {
  const closed = trades
    .filter(isClosed)
    // Chronological order matters for streaks and drawdown.
    .sort((a, b) => Date.parse(a.exitAt) - Date.parse(b.exitAt));

  const pnls = closed.map(tradePnl);
  const wins = pnls.filter((p) => p > 0);
  const losses = pnls.filter((p) => p < 0);

  const grossProfit = wins.reduce((a, b) => a + b, 0);
  const grossLoss = Math.abs(losses.reduce((a, b) => a + b, 0));
  const netPnl = pnls.reduce((a, b) => a + b, 0);

  const rValues = closed
    .map(tradeR)
    .filter((r): r is number => r !== null);

  return {
    totalTrades: trades.length,
    closedTrades: closed.length,
    openTrades: trades.length - closed.length,
    wins: wins.length,
    losses: losses.length,
    winRate: closed.length ? (wins.length / closed.length) * 100 : 0,
    netPnl,
    grossProfit,
    grossLoss,
    // Undefined rather than Infinity when there are no losses yet — a
    // "profit factor: ∞" tile reads as a bug, not as a perfect record.
    profitFactor: grossLoss > 0 ? grossProfit / grossLoss : null,
    averageWin: wins.length ? grossProfit / wins.length : 0,
    averageLoss: losses.length ? grossLoss / losses.length : 0,
    expectancy: closed.length ? netPnl / closed.length : 0,
    averageR: rValues.length
      ? rValues.reduce((a, b) => a + b, 0) / rValues.length
      : null,
    bestTrade: pnls.length ? Math.max(...pnls) : 0,
    worstTrade: pnls.length ? Math.min(...pnls) : 0,
    longestWinStreak: longestStreak(pnls, (p) => p > 0),
    longestLossStreak: longestStreak(pnls, (p) => p < 0),
    averageHoldMinutes: closed.length
      ? closed.reduce((sum, t) => sum + holdingMinutes(t), 0) / closed.length
      : 0,
    maxDrawdown: maxDrawdown(pnls),
  };
}

function longestStreak(pnls: number[], predicate: (p: number) => boolean) {
  let best = 0;
  let current = 0;
  for (const pnl of pnls) {
    current = predicate(pnl) ? current + 1 : 0;
    if (current > best) best = current;
  }
  return best;
}

/** Deepest drop from a running high of the cumulative P&L curve. */
function maxDrawdown(pnls: number[]) {
  let equity = 0;
  let peak = 0;
  let worst = 0;

  for (const pnl of pnls) {
    equity += pnl;
    if (equity > peak) peak = equity;
    const drawdown = peak - equity;
    if (drawdown > worst) worst = drawdown;
  }
  return worst;
}

/** Cumulative P&L curve, for the journal's equity sparkline. */
export function equityCurve(trades: JournalTrade[]): number[] {
  let equity = 0;
  return trades
    .filter(isClosed)
    .sort((a, b) => Date.parse(a.exitAt) - Date.parse(b.exitAt))
    .map((trade) => {
      equity += tradePnl(trade);
      return Number(equity.toFixed(2));
    });
}

/**
 * Groups closed trades by a dimension (setup, emotion, symbol, day of week)
 * and scores each bucket. This is the raw material the insight engine reads.
 */
export function groupPerformance(
  trades: JournalTrade[],
  by: (trade: ClosedTrade) => string | null,
): GroupPerformance[] {
  const buckets = new Map<string, ClosedTrade[]>();

  for (const trade of trades.filter(isClosed)) {
    const key = by(trade);
    if (!key) continue;
    const list = buckets.get(key);
    if (list) list.push(trade);
    else buckets.set(key, [trade]);
  }

  return [...buckets.entries()]
    .map(([key, group]) => {
      const pnls = group.map(tradePnl);
      const netPnl = pnls.reduce((a, b) => a + b, 0);
      const wins = pnls.filter((p) => p > 0).length;

      return {
        key,
        trades: group.length,
        wins,
        winRate: (wins / group.length) * 100,
        netPnl,
        expectancy: netPnl / group.length,
      };
    })
    .sort((a, b) => b.netPnl - a.netPnl);
}

const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export const bySetup = (t: ClosedTrade) => t.setup?.trim() || null;
export const byEmotion = (t: ClosedTrade) => t.emotion?.trim() || null;
export const bySymbol = (t: ClosedTrade) => t.symbol;
export const byWeekday = (t: ClosedTrade) =>
  DAY_NAMES[new Date(t.entryAt).getUTCDay()];
export const bySide = (t: ClosedTrade) => t.side;
