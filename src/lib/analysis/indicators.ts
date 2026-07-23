import type { Candle } from "@/lib/analysis/types";

/**
 * Technical indicators.
 *
 * Every function returns an array the **same length as the input**, with
 * `null` for the warm-up bars where the indicator isn't defined yet. Keeping
 * the arrays index-aligned with the candles means callers never have to
 * reason about offsets — `rsi[i]` always describes `candles[i]`.
 */

export type Series = (number | null)[];

/** Simple moving average. */
export function sma(values: number[], period: number): Series {
  const out: Series = new Array(values.length).fill(null);
  if (period <= 0) return out;

  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

/** Exponential moving average, seeded with an SMA of the first `period` bars. */
export function ema(values: number[], period: number): Series {
  const out: Series = new Array(values.length).fill(null);
  if (period <= 0 || values.length < period) return out;

  const k = 2 / (period + 1);
  let prev = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  out[period - 1] = prev;

  for (let i = period; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

/**
 * Relative Strength Index, Wilder's smoothing.
 *
 * Wilder's method (not a plain average of the last N changes) is what every
 * charting platform uses — a simple-average RSI produces visibly different
 * values and would disagree with whatever chart the user is also looking at.
 */
export function rsi(values: number[], period = 14): Series {
  const out: Series = new Array(values.length).fill(null);
  if (values.length <= period) return out;

  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i++) {
    const change = values[i] - values[i - 1];
    if (change >= 0) gains += change;
    else losses -= change;
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;
  out[period] = toRsi(avgGain, avgLoss);

  for (let i = period + 1; i < values.length; i++) {
    const change = values[i] - values[i - 1];
    const gain = change > 0 ? change : 0;
    const loss = change < 0 ? -change : 0;
    // Wilder smoothing: previous average carries (period - 1) weight.
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    out[i] = toRsi(avgGain, avgLoss);
  }
  return out;
}

function toRsi(avgGain: number, avgLoss: number) {
  // No down moves at all — RSI is 100 by definition, and dividing would blow up.
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

/** Average True Range — the volatility unit used to size structure zones. */
export function atr(candles: Candle[], period = 14): Series {
  const out: Series = new Array(candles.length).fill(null);
  if (candles.length <= period) return out;

  const trueRanges: number[] = [0];
  for (let i = 1; i < candles.length; i++) {
    const c = candles[i];
    const prevClose = candles[i - 1].close;
    trueRanges.push(
      Math.max(
        c.high - c.low,
        Math.abs(c.high - prevClose),
        Math.abs(c.low - prevClose),
      ),
    );
  }

  let prev =
    trueRanges.slice(1, period + 1).reduce((a, b) => a + b, 0) / period;
  out[period] = prev;

  for (let i = period + 1; i < candles.length; i++) {
    prev = (prev * (period - 1) + trueRanges[i]) / period;
    out[i] = prev;
  }
  return out;
}

export const closes = (candles: Candle[]) => candles.map((c) => c.close);

/**
 * True when a series crossed a level between the two most recent bars.
 *
 * Alerts must fire on the *transition*, not on the state — otherwise a rule
 * like "RSI above 70" re-fires on every bar for as long as RSI stays there.
 */
export function crossed(
  series: Series,
  level: number,
  direction: "above" | "below",
  index: number,
): boolean {
  const now = series[index];
  const prev = series[index - 1];
  if (now == null || prev == null) return false;

  return direction === "above"
    ? prev <= level && now > level
    : prev >= level && now < level;
}

/** True when series `a` crossed series `b` between the two most recent bars. */
export function crossedSeries(
  a: Series,
  b: Series,
  direction: "above" | "below",
  index: number,
): boolean {
  const aNow = a[index];
  const aPrev = a[index - 1];
  const bNow = b[index];
  const bPrev = b[index - 1];
  if (aNow == null || aPrev == null || bNow == null || bPrev == null) {
    return false;
  }

  return direction === "above"
    ? aPrev <= bPrev && aNow > bNow
    : aPrev >= bPrev && aNow < bNow;
}
