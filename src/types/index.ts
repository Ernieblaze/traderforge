/** Shared domain types. Mirror these in the Supabase schema as tables land. */

export type Position = {
  id: string;
  symbol: string;
  name: string;
  side: "long" | "short";
  quantity: number;
  entryPrice: number;
  lastPrice: number;
};

export type EquityPoint = {
  /** ISO date, `YYYY-MM-DD`. */
  date: string;
  equity: number;
};

export type WatchlistItem = {
  id: string;
  symbol: string;
  name: string;
  price: number;
  changePercent: number;
  /** ~20 recent closes, oldest first — drives the row sparkline. */
  trend: number[];
};

export type AlertSeverity = "critical" | "warning" | "info";

export type Alert = {
  id: string;
  severity: AlertSeverity;
  symbol: string;
  title: string;
  detail: string;
  /** Pre-formatted relative time, e.g. "12m ago". */
  when: string;
  read: boolean;
};

export type RiskSummary = {
  /** 0–100; higher is riskier. */
  score: number;
  marginUsed: number;
  marginAvailable: number;
  dailyLossUsed: number;
  dailyLossLimit: number;
  largestPositionPercent: number;
  openPositions: number;
};

export type BillingInterval = "monthly" | "biannual" | "annual";

export type SubscriptionStatus =
  | "trialing"
  | "active"
  | "past_due"
  | "canceled";

export type Subscription = {
  id: string;
  userId: string;
  interval: BillingInterval;
  status: SubscriptionStatus;
  /** `paystack` for card/bank, `manual_usd` for admin-recorded transfers. */
  provider: "paystack" | "manual_usd";
  /** Amount actually received — may be less than list price for manual plans. */
  amountPaidUsd: number;
  currentPeriodEnd: string;
};

/** Unrealized P&L in account currency. */
export function positionPnl(p: Position) {
  const direction = p.side === "long" ? 1 : -1;
  return (p.lastPrice - p.entryPrice) * p.quantity * direction;
}

export function positionPnlPercent(p: Position) {
  const direction = p.side === "long" ? 1 : -1;
  return ((p.lastPrice - p.entryPrice) / p.entryPrice) * 100 * direction;
}

export function positionValue(p: Position) {
  return p.lastPrice * p.quantity;
}
