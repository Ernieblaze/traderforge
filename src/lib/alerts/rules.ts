import type { Timeframe } from "@/lib/analysis/types";

/**
 * Alert rule definitions.
 *
 * `params` is stored as JSONB, so the shape lives here in TypeScript rather
 * than in the database — adding a knob to a rule kind is a code change, not a
 * migration. `parseParams` is the single validation boundary: everything
 * downstream can treat params as trustworthy.
 */

export type AlertKind =
  | "price_cross"
  | "rsi"
  | "ema_cross"
  | "fvg"
  | "order_block"
  | "volume_spike";

export type AlertSeverity = "critical" | "warning" | "info";

export type RuleParams = {
  price_cross: { price: number; direction: "above" | "below" };
  rsi: { period: number; threshold: number; direction: "above" | "below" };
  ema_cross: { fast: number; slow: number; direction: "above" | "below" };
  fvg: { direction: "bullish" | "bearish" | "any"; minSizePercent: number };
  order_block: { direction: "bullish" | "bearish" | "any" };
  volume_spike: { multiple: number; lookback: number };
};

export type AlertRule = {
  id: string;
  userId: string;
  name: string;
  symbol: string;
  timeframe: Timeframe;
  kind: AlertKind;
  params: Record<string, unknown>;
  severity: AlertSeverity;
  notifyTelegram: boolean;
  enabled: boolean;
  cooldownMinutes: number;
  lastTriggeredAt: string | null;
  createdAt: string;
};

/** What the engine returns when a rule's condition is met. */
export type AlertTrigger = {
  title: string;
  detail: string;
  price: number;
  /** Candle time (unix seconds) that produced the trigger. */
  candleTime: number;
  /** Values that caused the fire, stored for the "why?" view. */
  context: Record<string, number | string | boolean>;
};

export const ALERT_KIND_META: Record<
  AlertKind,
  { label: string; description: string }
> = {
  price_cross: {
    label: "Price level",
    description: "Fires when price crosses a level you set.",
  },
  rsi: {
    label: "RSI threshold",
    description: "Fires when RSI crosses into overbought or oversold.",
  },
  ema_cross: {
    label: "EMA cross",
    description: "Fires when a fast EMA crosses a slow EMA.",
  },
  fvg: {
    label: "Fair value gap",
    description: "Fires when a new imbalance forms on the latest candle.",
  },
  order_block: {
    label: "Order block",
    description: "Fires when price returns into an unmitigated order block.",
  },
  volume_spike: {
    label: "Volume spike",
    description: "Fires when volume exceeds a multiple of its recent average.",
  },
};

export const DEFAULT_PARAMS: {
  [K in AlertKind]: RuleParams[K];
} = {
  price_cross: { price: 0, direction: "above" },
  rsi: { period: 14, threshold: 70, direction: "above" },
  ema_cross: { fast: 21, slow: 50, direction: "above" },
  fvg: { direction: "any", minSizePercent: 0.2 },
  order_block: { direction: "any" },
  volume_spike: { multiple: 2.5, lookback: 20 },
};

/**
 * Coerces stored JSONB into a valid params object for `kind`.
 *
 * Anything missing or nonsensical falls back to the default rather than
 * throwing: a single malformed rule row must not be able to crash the cron
 * job that is evaluating every other user's rules in the same pass.
 */
export function parseParams<K extends AlertKind>(
  kind: K,
  raw: unknown,
): RuleParams[K] {
  const input = (raw ?? {}) as Record<string, unknown>;
  const fallback = DEFAULT_PARAMS[kind];

  switch (kind) {
    case "price_cross":
      return {
        price: num(input.price, 0),
        direction: oneOf(input.direction, ["above", "below"], "above"),
      } as RuleParams[K];

    case "rsi":
      return {
        period: clamp(num(input.period, 14), 2, 100),
        threshold: clamp(num(input.threshold, 70), 1, 99),
        direction: oneOf(input.direction, ["above", "below"], "above"),
      } as RuleParams[K];

    case "ema_cross": {
      const fast = clamp(num(input.fast, 21), 2, 400);
      const slow = clamp(num(input.slow, 50), 2, 400);
      return {
        // A "cross" where fast >= slow is meaningless; keep them ordered.
        fast: Math.min(fast, slow),
        slow: Math.max(fast, slow) === fast ? fast + 1 : Math.max(fast, slow),
        direction: oneOf(input.direction, ["above", "below"], "above"),
      } as RuleParams[K];
    }

    case "fvg":
      return {
        direction: oneOf(
          input.direction,
          ["bullish", "bearish", "any"],
          "any",
        ),
        minSizePercent: clamp(num(input.minSizePercent, 0.2), 0, 50),
      } as RuleParams[K];

    case "order_block":
      return {
        direction: oneOf(
          input.direction,
          ["bullish", "bearish", "any"],
          "any",
        ),
      } as RuleParams[K];

    case "volume_spike":
      return {
        multiple: clamp(num(input.multiple, 2.5), 1.1, 50),
        lookback: clamp(num(input.lookback, 20), 3, 200),
      } as RuleParams[K];

    default:
      return fallback;
  }
}

function num(value: unknown, fallback: number) {
  const parsed = typeof value === "string" ? Number(value) : value;
  return typeof parsed === "number" && Number.isFinite(parsed)
    ? parsed
    : fallback;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function oneOf<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

/** Human-readable one-liner for a rule, used in cards and Telegram messages. */
export function describeRule(rule: Pick<AlertRule, "kind" | "params">) {
  switch (rule.kind) {
    case "price_cross": {
      const p = parseParams("price_cross", rule.params);
      return `Price crosses ${p.direction} ${p.price}`;
    }
    case "rsi": {
      const p = parseParams("rsi", rule.params);
      return `RSI(${p.period}) crosses ${p.direction} ${p.threshold}`;
    }
    case "ema_cross": {
      const p = parseParams("ema_cross", rule.params);
      return `EMA ${p.fast} crosses ${p.direction} EMA ${p.slow}`;
    }
    case "fvg": {
      const p = parseParams("fvg", rule.params);
      const dir = p.direction === "any" ? "" : `${p.direction} `;
      return `New ${dir}FVG ≥ ${p.minSizePercent}%`;
    }
    case "order_block": {
      const p = parseParams("order_block", rule.params);
      const dir = p.direction === "any" ? "" : `${p.direction} `;
      return `Price mitigates a ${dir}order block`;
    }
    case "volume_spike": {
      const p = parseParams("volume_spike", rule.params);
      return `Volume > ${p.multiple}x its ${p.lookback}-bar average`;
    }
  }
}

/** True when the rule's cooldown window has elapsed. */
export function isOffCooldown(
  rule: Pick<AlertRule, "cooldownMinutes" | "lastTriggeredAt">,
  now = new Date(),
) {
  if (!rule.lastTriggeredAt) return true;
  const elapsedMs = now.getTime() - new Date(rule.lastTriggeredAt).getTime();
  return elapsedMs >= rule.cooldownMinutes * 60_000;
}
