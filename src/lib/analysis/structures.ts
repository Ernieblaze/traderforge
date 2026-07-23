import { atr } from "@/lib/analysis/indicators";
import type {
  Candle,
  FairValueGap,
  OrderBlock,
  SwingPoint,
} from "@/lib/analysis/types";

/**
 * Price-structure detection: fair value gaps, order blocks, swing points.
 *
 * These are the same primitives the chart overlays and the alert engine both
 * consume, which is why they live in one pure module with no I/O — the exact
 * zone the user sees drawn on the chart is the zone the alert fired on.
 */

/**
 * Fair value gaps (three-candle imbalance).
 *
 * Bullish: candle i+1's low sits above candle i-1's high, so the range between
 * them never traded. Bearish is the mirror. The middle candle is the
 * displacement that caused the gap.
 */
export function detectFairValueGaps(
  candles: Candle[],
  { minSizePercent = 0.1 }: { minSizePercent?: number } = {},
): FairValueGap[] {
  const gaps: FairValueGap[] = [];

  for (let i = 1; i < candles.length - 1; i++) {
    const prev = candles[i - 1];
    const next = candles[i + 1];

    let direction: "bullish" | "bearish" | null = null;
    let top = 0;
    let bottom = 0;

    if (next.low > prev.high) {
      direction = "bullish";
      top = next.low;
      bottom = prev.high;
    } else if (next.high < prev.low) {
      direction = "bearish";
      top = prev.low;
      bottom = next.high;
    }

    if (!direction) continue;

    const sizePercent = ((top - bottom) / candles[i].close) * 100;
    if (sizePercent < minSizePercent) continue;

    // Walk forward to see whether price has since traded through the gap.
    // A gap is "filled" once the opposite edge is breached, not merely touched.
    let filledAt: number | null = null;
    for (let j = i + 2; j < candles.length; j++) {
      const c = candles[j];
      const done = direction === "bullish" ? c.low <= bottom : c.high >= top;
      if (done) {
        filledAt = c.time;
        break;
      }
    }

    gaps.push({
      direction,
      index: i,
      time: candles[i].time,
      top,
      bottom,
      sizePercent,
      filled: filledAt !== null,
      filledAt,
    });
  }

  return gaps;
}

/**
 * Order blocks: the last opposing candle before a displacement move.
 *
 * "Displacement" is measured in ATR rather than as a fixed percentage — a 2%
 * move means something very different on a stablecoin pair than on a small-cap,
 * and an ATR multiple is the only threshold that transfers across symbols.
 */
export function detectOrderBlocks(
  candles: Candle[],
  {
    displacementAtr = 1.5,
    lookahead = 3,
  }: { displacementAtr?: number; lookahead?: number } = {},
): OrderBlock[] {
  const blocks: OrderBlock[] = [];
  const atrSeries = atr(candles, 14);

  for (let i = 1; i < candles.length - lookahead; i++) {
    const candle = candles[i];
    const volatility = atrSeries[i];
    if (volatility == null || volatility === 0) continue;

    // Measure the move over the next few bars from this candle's close.
    const window = candles.slice(i + 1, i + 1 + lookahead);
    const moveUp = Math.max(...window.map((c) => c.high)) - candle.close;
    const moveDown = candle.close - Math.min(...window.map((c) => c.low));

    const isDown = candle.close < candle.open;
    const isUp = candle.close > candle.open;

    let direction: "bullish" | "bearish" | null = null;
    let strength = 0;

    // Bullish OB: a down candle immediately before a strong push up.
    if (isDown && moveUp / volatility >= displacementAtr) {
      direction = "bullish";
      strength = moveUp / volatility;
    } else if (isUp && moveDown / volatility >= displacementAtr) {
      direction = "bearish";
      strength = moveDown / volatility;
    }

    if (!direction) continue;

    // The zone is the candle's full range, wick to wick.
    const top = candle.high;
    const bottom = candle.low;

    // Mitigation = price returning into the zone after the displacement.
    let mitigatedAt: number | null = null;
    for (let j = i + lookahead + 1; j < candles.length; j++) {
      const c = candles[j];
      const back =
        direction === "bullish" ? c.low <= top : c.high >= bottom;
      if (back) {
        mitigatedAt = c.time;
        break;
      }
    }

    blocks.push({
      direction,
      index: i,
      time: candle.time,
      top,
      bottom,
      strength,
      mitigated: mitigatedAt !== null,
      mitigatedAt,
    });
  }

  // Overlapping blocks from consecutive candles are noise — keep the strongest
  // in any cluster of zones that share price space.
  return dedupeZones(blocks);
}

function dedupeZones(blocks: OrderBlock[]): OrderBlock[] {
  const kept: OrderBlock[] = [];

  for (const block of blocks.slice().sort((a, b) => b.strength - a.strength)) {
    const overlaps = kept.some(
      (k) =>
        k.direction === block.direction &&
        block.bottom <= k.top &&
        block.top >= k.bottom,
    );
    if (!overlaps) kept.push(block);
  }

  return kept.sort((a, b) => a.index - b.index);
}

/**
 * Swing highs and lows — a bar whose extreme exceeds `strength` bars on both
 * sides. Used for structure lines and as the anchor for break-of-structure.
 */
export function detectSwings(candles: Candle[], strength = 3): SwingPoint[] {
  const swings: SwingPoint[] = [];

  for (let i = strength; i < candles.length - strength; i++) {
    const window = candles.slice(i - strength, i + strength + 1);
    const candle = candles[i];

    if (window.every((c) => c === candle || c.high < candle.high)) {
      swings.push({
        type: "high",
        index: i,
        time: candle.time,
        price: candle.high,
      });
    } else if (window.every((c) => c === candle || c.low > candle.low)) {
      swings.push({
        type: "low",
        index: i,
        time: candle.time,
        price: candle.low,
      });
    }
  }

  return swings;
}

/** True when `price` sits inside a zone (inclusive of both edges). */
export function inZone(price: number, zone: { top: number; bottom: number }) {
  return price >= zone.bottom && price <= zone.top;
}
