import { isClosed, type JournalTrade } from "@/lib/journal/types";

/**
 * Position sizing and exposure math.
 *
 * Pure functions with no I/O, so the numbers a trader is about to bet real
 * money on are unit-testable. Every function returns `null` (or a flagged
 * result) rather than a plausible-looking wrong number when its inputs don't
 * support an answer — a sizing calculator that silently returns garbage is
 * worse than one that refuses.
 */

export type RiskSettings = {
  accountBalance: number;
  riskPerTradePercent: number;
  dailyLossLimitPercent: number;
  maxOpenRiskPercent: number;
  maxPositionPercent: number;
};

export const DEFAULT_RISK_SETTINGS: RiskSettings = {
  accountBalance: 0,
  riskPerTradePercent: 1,
  dailyLossLimitPercent: 3,
  maxOpenRiskPercent: 6,
  maxPositionPercent: 25,
};

export type SizingInput = {
  balance: number;
  riskPercent: number;
  entry: number;
  stop: number;
  /** Optional — enables the reward:risk figure. */
  target?: number | null;
  /** Cap on any single position as a percent of the account. */
  maxPositionPercent: number;
};

export type SizingResult = {
  /** Currency at risk if the stop fills. */
  riskAmount: number;
  /** Distance from entry to stop, per unit. */
  riskPerUnit: number;
  /** Units to buy/sell. */
  positionSize: number;
  /** `positionSize * entry` — what the position is actually worth. */
  notional: number;
  /** Notional as a percent of the account. Above 100 means leverage. */
  notionalPercent: number;
  /** Reward:risk, when a target was supplied. */
  rewardToRisk: number | null;
  /** Direction implied by where the stop sits relative to entry. */
  direction: "long" | "short";
  /** True when the position cap forced a smaller size than risk alone would. */
  cappedByPositionLimit: boolean;
  /** Size before the position cap was applied. */
  uncappedPositionSize: number;
};

/**
 * The core calculation.
 *
 * Sizing from a *stop distance* rather than from a fixed notional is the whole
 * point: it makes every trade risk the same amount regardless of how volatile
 * the instrument is, which is what makes results comparable in R.
 */
export function calculatePosition(input: SizingInput): SizingResult | null {
  const { balance, riskPercent, entry, stop, target, maxPositionPercent } =
    input;

  // Every one of these makes the result meaningless rather than merely odd.
  if (!Number.isFinite(balance) || balance <= 0) return null;
  if (!Number.isFinite(entry) || entry <= 0) return null;
  if (!Number.isFinite(stop) || stop <= 0) return null;
  if (entry === stop) return null;
  if (!Number.isFinite(riskPercent) || riskPercent <= 0) return null;

  const riskAmount = balance * (riskPercent / 100);
  const riskPerUnit = Math.abs(entry - stop);
  const uncappedPositionSize = riskAmount / riskPerUnit;

  // A tight stop on a large account can imply a position bigger than the
  // account. The cap is what stops "1% risk" from quietly becoming 8x leverage.
  const maxNotional = balance * (maxPositionPercent / 100);
  const maxSizeByNotional = maxNotional / entry;
  const cappedByPositionLimit = uncappedPositionSize > maxSizeByNotional;
  const positionSize = Math.min(uncappedPositionSize, maxSizeByNotional);

  const notional = positionSize * entry;
  const direction: "long" | "short" = stop < entry ? "long" : "short";

  let rewardToRisk: number | null = null;
  if (target != null && Number.isFinite(target) && target > 0) {
    const reward = Math.abs(target - entry);
    // A target on the wrong side of entry is a data-entry mistake, not a
    // negative R:R — report nothing rather than a misleading number.
    const targetIsAhead =
      direction === "long" ? target > entry : target < entry;
    rewardToRisk = targetIsAhead ? reward / riskPerUnit : null;
  }

  return {
    riskAmount,
    riskPerUnit,
    positionSize,
    notional,
    notionalPercent: (notional / balance) * 100,
    rewardToRisk,
    direction,
    cappedByPositionLimit,
    uncappedPositionSize,
  };
}

// ---------------------------------------------------------------------------
// Exposure
// ---------------------------------------------------------------------------

export type OpenExposure = {
  tradeId: string;
  symbol: string;
  side: "long" | "short";
  notional: number;
  /** Currency at risk if the stop fills. `null` when no stop was recorded. */
  openRisk: number | null;
  riskPercent: number | null;
  notionalPercent: number;
};

export type ExposureSummary = {
  positions: OpenExposure[];
  totalNotional: number;
  /**
   * "Portfolio heat" — total currency at risk across every open position if
   * every stop filled at once. The number most traders never compute, and the
   * one that explains bad weeks.
   */
  totalOpenRisk: number;
  openRiskPercent: number;
  /** Positions with no stop recorded — their risk is unbounded and uncounted. */
  positionsWithoutStop: number;
  largestPositionPercent: number;
};

export function summarizeExposure(
  trades: JournalTrade[],
  balance: number,
): ExposureSummary {
  const open = trades.filter((t) => !isClosed(t));

  const positions: OpenExposure[] = open.map((trade) => {
    const notional = trade.entryPrice * trade.quantity;
    const openRisk =
      trade.stopLoss == null
        ? null
        : Math.abs(trade.entryPrice - trade.stopLoss) * trade.quantity;

    return {
      tradeId: trade.id,
      symbol: trade.symbol,
      side: trade.side,
      notional,
      openRisk,
      riskPercent:
        openRisk != null && balance > 0 ? (openRisk / balance) * 100 : null,
      notionalPercent: balance > 0 ? (notional / balance) * 100 : 0,
    };
  });

  const totalNotional = positions.reduce((sum, p) => sum + p.notional, 0);
  // Positions without a stop contribute 0 here — which is precisely why
  // `positionsWithoutStop` is surfaced alongside it. The heat number is a
  // floor, not a ceiling, whenever that count is above zero.
  const totalOpenRisk = positions.reduce((sum, p) => sum + (p.openRisk ?? 0), 0);

  return {
    positions: positions.sort((a, b) => b.notional - a.notional),
    totalNotional,
    totalOpenRisk,
    openRiskPercent: balance > 0 ? (totalOpenRisk / balance) * 100 : 0,
    positionsWithoutStop: positions.filter((p) => p.openRisk === null).length,
    largestPositionPercent: positions.length
      ? Math.max(...positions.map((p) => p.notionalPercent))
      : 0,
  };
}

// ---------------------------------------------------------------------------
// Limit checks
// ---------------------------------------------------------------------------

export type LimitCheck = {
  id: string;
  label: string;
  used: number;
  limit: number;
  /** 0–100+; above 100 means the limit is breached. */
  usagePercent: number;
  breached: boolean;
  hint: string;
};

export function checkLimits(
  settings: RiskSettings,
  exposure: ExposureSummary,
): LimitCheck[] {
  const { accountBalance: balance } = settings;
  if (balance <= 0) return [];

  const maxOpenRisk = balance * (settings.maxOpenRiskPercent / 100);
  const maxPosition = balance * (settings.maxPositionPercent / 100);
  const largestNotional = exposure.positions[0]?.notional ?? 0;

  return [
    {
      id: "open-risk",
      label: "Total open risk",
      used: exposure.totalOpenRisk,
      limit: maxOpenRisk,
      usagePercent: (exposure.totalOpenRisk / maxOpenRisk) * 100,
      breached: exposure.totalOpenRisk > maxOpenRisk,
      hint: `All stops filling at once would cost ${pct(exposure.openRiskPercent)} of the account.`,
    },
    {
      id: "largest-position",
      label: "Largest position",
      used: largestNotional,
      limit: maxPosition,
      usagePercent: (largestNotional / maxPosition) * 100,
      breached: largestNotional > maxPosition,
      hint: `Your biggest position is ${pct(exposure.largestPositionPercent)} of the account.`,
    },
    {
      id: "gross-exposure",
      label: "Gross exposure",
      used: exposure.totalNotional,
      limit: balance,
      usagePercent: (exposure.totalNotional / balance) * 100,
      breached: exposure.totalNotional > balance,
      hint:
        exposure.totalNotional > balance
          ? "Deployed capital exceeds your balance — you are using leverage."
          : "Total capital currently deployed across open positions.",
    },
  ];
}

function pct(value: number) {
  return `${value.toFixed(1)}%`;
}

/** Overall 0–100 risk score, for the dashboard dial. */
export function riskScore(
  settings: RiskSettings,
  exposure: ExposureSummary,
): number {
  if (settings.accountBalance <= 0) return 0;

  const heat = Math.min(
    exposure.openRiskPercent / settings.maxOpenRiskPercent,
    1.5,
  );
  const concentration = Math.min(
    exposure.largestPositionPercent / settings.maxPositionPercent,
    1.5,
  );
  const gross = Math.min(
    exposure.totalNotional / settings.accountBalance,
    1.5,
  );

  // Heat is weighted heaviest — it is the measure that actually blows accounts
  // up, whereas gross exposure alone can be perfectly safe with tight stops.
  const weighted = heat * 0.5 + concentration * 0.3 + gross * 0.2;
  return Math.round(Math.min(weighted, 1.5) * (100 / 1.5));
}
