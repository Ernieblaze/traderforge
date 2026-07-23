import {
  closes,
  crossed,
  crossedSeries,
  ema,
  rsi,
} from "@/lib/analysis/indicators";
import {
  detectFairValueGaps,
  detectOrderBlocks,
  inZone,
} from "@/lib/analysis/structures";
import type { Candle } from "@/lib/analysis/types";
import { parseParams, type AlertRule, type AlertTrigger } from "@/lib/alerts/rules";

/**
 * The alert engine.
 *
 * `evaluateRule` is a pure function of (rule, candles) — no database, no
 * network, no clock. That is deliberate: the entire triggering logic can be
 * exercised against a fixed candle array in a unit test, and the cron route
 * around it stays a thin loop over I/O.
 *
 * Every rule evaluates only the **most recent closed candle** and fires on a
 * transition, never on a state. A rule that fired on state would re-fire every
 * single bar for as long as its condition held — the cooldown would mask it,
 * but the alert would still be describing the wrong moment.
 */
export function evaluateRule(
  rule: Pick<AlertRule, "kind" | "params" | "symbol">,
  candles: Candle[],
): AlertTrigger | null {
  // Need at least a couple of bars to detect a transition at all.
  if (candles.length < 3) return null;

  const i = candles.length - 1;
  const last = candles[i];

  switch (rule.kind) {
    case "price_cross": {
      const p = parseParams("price_cross", rule.params);
      const series = closes(candles);
      if (!crossed(series, p.price, p.direction, i)) return null;

      return {
        title: `${rule.symbol} crossed ${p.direction} ${p.price}`,
        detail: `Price is ${last.close}, having crossed your ${p.price} level from ${candles[i - 1].close}.`,
        price: last.close,
        candleTime: last.time,
        context: {
          level: p.price,
          previousClose: candles[i - 1].close,
          close: last.close,
        },
      };
    }

    case "rsi": {
      const p = parseParams("rsi", rule.params);
      const series = rsi(closes(candles), p.period);
      if (!crossed(series, p.threshold, p.direction, i)) return null;

      const value = series[i]!;
      const zone =
        p.direction === "above" ? "overbought" : "oversold";

      return {
        title: `${rule.symbol} RSI ${zone}`,
        detail: `RSI(${p.period}) is ${value.toFixed(1)}, crossing ${p.direction} ${p.threshold}.`,
        price: last.close,
        candleTime: last.time,
        context: { rsi: Number(value.toFixed(2)), threshold: p.threshold },
      };
    }

    case "ema_cross": {
      const p = parseParams("ema_cross", rule.params);
      const values = closes(candles);
      const fast = ema(values, p.fast);
      const slow = ema(values, p.slow);
      if (!crossedSeries(fast, slow, p.direction, i)) return null;

      const label = p.direction === "above" ? "golden cross" : "death cross";

      return {
        title: `${rule.symbol} ${label}`,
        detail: `EMA ${p.fast} crossed ${p.direction} EMA ${p.slow} at ${last.close}.`,
        price: last.close,
        candleTime: last.time,
        context: {
          fast: Number(fast[i]!.toFixed(4)),
          slow: Number(slow[i]!.toFixed(4)),
        },
      };
    }

    case "fvg": {
      const p = parseParams("fvg", rule.params);
      const gaps = detectFairValueGaps(candles, {
        minSizePercent: p.minSizePercent,
      });

      // A three-candle gap is only confirmed once its third candle closes, so
      // the newest possible gap is centred on the second-to-last bar.
      const fresh = gaps.find((g) => g.index === i - 1);
      if (!fresh) return null;
      if (p.direction !== "any" && fresh.direction !== p.direction) return null;

      return {
        title: `${rule.symbol} ${fresh.direction} FVG formed`,
        detail: `A ${fresh.sizePercent.toFixed(2)}% imbalance opened between ${fresh.bottom} and ${fresh.top}.`,
        price: last.close,
        candleTime: last.time,
        context: {
          direction: fresh.direction,
          top: fresh.top,
          bottom: fresh.bottom,
          sizePercent: Number(fresh.sizePercent.toFixed(3)),
        },
      };
    }

    case "order_block": {
      const p = parseParams("order_block", rule.params);
      const blocks = detectOrderBlocks(candles);

      // Fire on the bar that first re-enters a zone: the previous candle was
      // outside it and this one is inside. Testing "inside" alone would fire
      // for every bar spent in the zone.
      const hit = blocks.find((block) => {
        if (block.index >= i - 1) return false;
        if (p.direction !== "any" && block.direction !== p.direction) {
          return false;
        }
        const wasOutside = !inZone(candles[i - 1].close, block);
        const isInside = inZone(last.close, block);
        return wasOutside && isInside;
      });

      if (!hit) return null;

      return {
        title: `${rule.symbol} tapped a ${hit.direction} order block`,
        detail: `Price returned into the ${hit.bottom}–${hit.top} zone (${hit.strength.toFixed(1)}x ATR displacement).`,
        price: last.close,
        candleTime: last.time,
        context: {
          direction: hit.direction,
          top: hit.top,
          bottom: hit.bottom,
          strength: Number(hit.strength.toFixed(2)),
        },
      };
    }

    case "volume_spike": {
      const p = parseParams("volume_spike", rule.params);
      if (candles.length < p.lookback + 1) return null;

      // Average excludes the current bar — otherwise a big spike inflates the
      // very baseline it is being compared against.
      const window = candles.slice(i - p.lookback, i);
      const average =
        window.reduce((sum, c) => sum + c.volume, 0) / window.length;
      if (average === 0) return null;

      const ratio = last.volume / average;
      if (ratio < p.multiple) return null;

      // Only fire on the transition into the spike.
      const prevRatio = candles[i - 1].volume / average;
      if (prevRatio >= p.multiple) return null;

      return {
        title: `${rule.symbol} volume spike`,
        detail: `Volume is ${ratio.toFixed(1)}x its ${p.lookback}-bar average.`,
        price: last.close,
        candleTime: last.time,
        context: {
          ratio: Number(ratio.toFixed(2)),
          volume: last.volume,
          average: Math.round(average),
        },
      };
    }

    default:
      return null;
  }
}
