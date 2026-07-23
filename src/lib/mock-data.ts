import type {
  Alert,
  EquityPoint,
  Position,
  RiskSummary,
  WatchlistItem,
} from "@/types";

/**
 * Placeholder data so the UI is fully alive before Supabase is wired up.
 *
 * Everything here is deterministic — no `Math.random()`, no `Date.now()`.
 * Random or clock-derived values would differ between the server render and
 * the client hydration and produce mismatch warnings (and, in a statically
 * prerendered route, silently freeze at build time).
 *
 * Delete this file once `src/lib/queries/` reads from the database.
 */

export const MOCK_POSITIONS: Position[] = [
  { id: "1", symbol: "NVDA", name: "NVIDIA", side: "long", quantity: 120, entryPrice: 118.4, lastPrice: 134.62 },
  { id: "2", symbol: "AAPL", name: "Apple", side: "long", quantity: 200, entryPrice: 227.1, lastPrice: 231.88 },
  { id: "3", symbol: "TSLA", name: "Tesla", side: "short", quantity: 60, entryPrice: 262.5, lastPrice: 274.05 },
  { id: "4", symbol: "BTC", name: "Bitcoin", side: "long", quantity: 0.85, entryPrice: 61240, lastPrice: 68910 },
  { id: "5", symbol: "MSFT", name: "Microsoft", side: "long", quantity: 75, entryPrice: 421.3, lastPrice: 416.72 },
];

/** 90 days of equity, generated from a fixed formula so SSR and CSR agree. */
export const MOCK_EQUITY: EquityPoint[] = Array.from({ length: 90 }, (_, i) => {
  const drift = i * 385;
  const wave = Math.sin(i / 6) * 2400 + Math.sin(i / 2.3) * 900;
  const date = new Date(Date.UTC(2026, 3, 24 + i));
  return {
    date: date.toISOString().slice(0, 10),
    equity: Math.round(148_000 + drift + wave),
  };
});

/** Deterministic 20-point trend seeded by symbol, shaped toward `changePct`. */
function trendFor(seed: number, changePercent: number): number[] {
  return Array.from({ length: 20 }, (_, i) => {
    const slope = (changePercent / 100) * i * 1.4;
    const noise = Math.sin((i + seed) / 1.7) * 1.1 + Math.sin((i + seed) / 4) * 1.8;
    return Number((100 + slope + noise).toFixed(2));
  });
}

export const MOCK_WATCHLIST: WatchlistItem[] = [
  { id: "w1", symbol: "SPY", name: "S&P 500 ETF", price: 604.18, changePercent: 0.62, trend: trendFor(1, 0.62) },
  { id: "w2", symbol: "ETH", name: "Ethereum", price: 3412.55, changePercent: 3.18, trend: trendFor(4, 3.18) },
  { id: "w3", symbol: "AMD", name: "Advanced Micro", price: 168.02, changePercent: -1.44, trend: trendFor(7, -1.44) },
  { id: "w4", symbol: "GOLD", name: "Gold Spot", price: 2688.4, changePercent: 0.21, trend: trendFor(11, 0.21) },
  { id: "w5", symbol: "META", name: "Meta Platforms", price: 596.31, changePercent: -0.87, trend: trendFor(15, -0.87) },
];

export const MOCK_ALERTS: Alert[] = [
  {
    id: "a1",
    severity: "critical",
    symbol: "TSLA",
    title: "Stop-loss within 1.2%",
    detail: "Short position is $3.10 from your stop at $277.15.",
    when: "4m ago",
    read: false,
  },
  {
    id: "a2",
    severity: "warning",
    symbol: "BTC",
    title: "Position size above plan",
    detail: "BTC is 31% of equity — your rule caps a single name at 25%.",
    when: "38m ago",
    read: false,
  },
  {
    id: "a3",
    severity: "info",
    symbol: "NVDA",
    title: "Price target hit",
    detail: "NVDA crossed $134.00. Consider trimming per your exit plan.",
    when: "2h ago",
    read: false,
  },
  {
    id: "a4",
    severity: "info",
    symbol: "SPY",
    title: "Earnings week ahead",
    detail: "18 holdings in your watchlist report in the next 5 sessions.",
    when: "Yesterday",
    read: true,
  },
];

export const MOCK_RISK: RiskSummary = {
  score: 62,
  marginUsed: 84_200,
  marginAvailable: 145_000,
  dailyLossUsed: 1_180,
  dailyLossLimit: 3_500,
  largestPositionPercent: 31,
  openPositions: MOCK_POSITIONS.length,
};
