/**
 * Number formatting for the trading UI.
 *
 * Every figure that can move up or down should go through one of these so the
 * sign, precision and grouping stay consistent across the whole dashboard.
 */

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const usdCompact = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});

/** `$12,340.50` — or `$12.3K` when `compact`. */
export function formatCurrency(value: number, compact = false) {
  return compact ? usdCompact.format(value) : usd.format(value);
}

/** Always signed, e.g. `+$240.10` / `-$18.00`. Used for P&L. */
export function formatSignedCurrency(value: number) {
  return `${value >= 0 ? "+" : "-"}${usd.format(Math.abs(value))}`;
}

/** Always signed, e.g. `+2.41%`. Pass `0.0241` or `2.41` via `alreadyPercent`. */
export function formatPercent(value: number, alreadyPercent = true) {
  const pct = alreadyPercent ? value : value * 100;
  return `${pct >= 0 ? "+" : "-"}${Math.abs(pct).toFixed(2)}%`;
}

/**
 * Named format, so a Server Component can tell a Client Component *how* to
 * render a number without passing a function across the boundary (functions
 * aren't serializable and React rejects them).
 */
export type NumberFormatKind =
  | "currency"
  | "currency-compact"
  | "signed-currency"
  | "signed-percent"
  | "percent"
  | "ratio"
  | "units"
  | "integer";

export function formatBy(kind: NumberFormatKind, value: number): string {
  switch (kind) {
    case "currency":
      return formatCurrency(value);
    case "currency-compact":
      return formatCurrency(value, true);
    case "signed-currency":
      return formatSignedCurrency(value);
    case "signed-percent":
      return formatPercent(value);
    case "percent":
      return `${value.toFixed(1)}%`;
    case "ratio":
      // Unsigned multiple, e.g. a 1.84 profit factor.
      return value.toFixed(2);
    case "units":
      // Share/contract/coin counts. Whole numbers read cleanly; fractional
      // sizes (crypto) need decimals, so precision follows magnitude.
      return value >= 100
        ? Math.round(value).toLocaleString("en-US")
        : value.toFixed(value >= 1 ? 2 : 6);
    case "integer":
      return Math.round(value).toLocaleString("en-US");
  }
}

/** Semantic direction for a delta — drives gain/loss/neutral coloring. */
export type Direction = "up" | "down" | "flat";

export function directionOf(value: number): Direction {
  if (value > 0) return "up";
  if (value < 0) return "down";
  return "flat";
}

/** Tailwind text color for a delta. Keeps gain/loss usage in one place. */
export function directionTextClass(value: number) {
  return value > 0
    ? "text-gain"
    : value < 0
      ? "text-loss"
      : "text-ink-muted";
}
