export type JournalTrade = {
  id: string;
  symbol: string;
  side: "long" | "short";
  quantity: number;
  entryPrice: number;
  /** Null while the position is still open. */
  exitPrice: number | null;
  stopLoss: number | null;
  takeProfit: number | null;
  fees: number;
  entryAt: string;
  exitAt: string | null;
  setup: string | null;
  emotion: string | null;
  notes: string | null;
  tags: string[];
  createdAt: string;
};

/** A closed trade — the only kind the statistics can score. */
export type ClosedTrade = JournalTrade & { exitPrice: number; exitAt: string };

export function isClosed(trade: JournalTrade): trade is ClosedTrade {
  return trade.exitPrice !== null && trade.exitAt !== null;
}

/** Realized P&L, net of fees. */
export function tradePnl(trade: ClosedTrade) {
  const direction = trade.side === "long" ? 1 : -1;
  return (
    (trade.exitPrice - trade.entryPrice) * trade.quantity * direction -
    trade.fees
  );
}

export function tradeReturnPercent(trade: ClosedTrade) {
  const direction = trade.side === "long" ? 1 : -1;
  return (
    ((trade.exitPrice - trade.entryPrice) / trade.entryPrice) * 100 * direction
  );
}

/**
 * Result in R (multiples of the risk taken), the only scale on which trades of
 * different sizes are comparable. Requires a stop — without one there is no
 * defined risk, and averaging raw dollars across position sizes is misleading.
 */
export function tradeR(trade: ClosedTrade): number | null {
  if (trade.stopLoss == null) return null;

  const riskPerUnit = Math.abs(trade.entryPrice - trade.stopLoss);
  if (riskPerUnit === 0) return null;

  const risk = riskPerUnit * trade.quantity;
  return tradePnl(trade) / risk;
}

export function holdingMinutes(trade: ClosedTrade) {
  return (
    (new Date(trade.exitAt).getTime() - new Date(trade.entryAt).getTime()) /
    60_000
  );
}

/** Common emotional states, offered as chips on the trade form. */
export const EMOTIONS = [
  "calm",
  "confident",
  "fomo",
  "revenge",
  "hesitant",
  "bored",
  "greedy",
  "anxious",
] as const;
