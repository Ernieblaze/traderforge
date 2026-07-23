/** Shared candle + structure types for the analysis layer. */

export type Candle = {
  /** Unix timestamp in **seconds** (Lightweight Charts' native unit). */
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

export type Timeframe = "5m" | "15m" | "1h" | "4h" | "1d";

export const TIMEFRAMES: Timeframe[] = ["5m", "15m", "1h", "4h", "1d"];

/** Seconds per bar — used to project candle times and size structure zones. */
export const TIMEFRAME_SECONDS: Record<Timeframe, number> = {
  "5m": 300,
  "15m": 900,
  "1h": 3600,
  "4h": 14400,
  "1d": 86400,
};

/**
 * A fair value gap: a three-candle imbalance where price moved so fast that
 * candle 1 and candle 3 don't overlap. The untouched space between them is
 * where the market skipped past resting orders.
 */
export type FairValueGap = {
  direction: "bullish" | "bearish";
  /** Index of the middle (displacement) candle. */
  index: number;
  time: number;
  /** Zone bounds, always `top > bottom`. */
  top: number;
  bottom: number;
  /** Gap height as a percent of price — the usual significance filter. */
  sizePercent: number;
  /** True once price has traded back through the whole gap. */
  filled: boolean;
  /** Candle time at which it filled, for drawing the zone's right edge. */
  filledAt: number | null;
};

/**
 * An order block: the last opposing candle before a displacement move. The
 * theory is that institutional orders were absorbed there, so price returning
 * to the zone often reacts.
 */
export type OrderBlock = {
  direction: "bullish" | "bearish";
  index: number;
  time: number;
  top: number;
  bottom: number;
  /** Size of the displacement that followed, in ATR multiples. */
  strength: number;
  /** True once price has traded back into the zone. */
  mitigated: boolean;
  mitigatedAt: number | null;
};

export type SwingPoint = {
  type: "high" | "low";
  index: number;
  time: number;
  price: number;
};
