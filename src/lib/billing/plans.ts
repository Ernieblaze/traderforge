/**
 * Plan catalog.
 *
 * Deliberately code, not a database table: pricing changes then go through
 * code review and deploy history rather than a hand-edited row, and a stale
 * price can't silently diverge between environments.
 *
 * All prices are USD. Paystack charges in a local currency — the conversion
 * happens at checkout and both figures are recorded on the payment.
 */

export type BillingInterval = "monthly" | "biannual" | "annual";

export type PlanCode = "starter" | "pro" | "elite";

export type Plan = {
  code: PlanCode;
  name: string;
  tagline: string;
  /** USD price per interval. `null` where the interval isn't offered. */
  prices: Record<BillingInterval, number | null>;
  features: string[];
  highlighted?: boolean;
};

export const INTERVAL_MONTHS: Record<BillingInterval, number> = {
  monthly: 1,
  biannual: 6,
  annual: 12,
};

export const INTERVAL_LABEL: Record<BillingInterval, string> = {
  monthly: "Monthly",
  biannual: "6 months",
  annual: "Yearly",
};

export const PLANS: Plan[] = [
  {
    code: "starter",
    name: "Starter",
    tagline: "Everything you need to keep an honest journal.",
    prices: { monthly: 0, biannual: 0, annual: 0 },
    features: [
      "Unlimited trade journal entries",
      "Full performance statistics",
      "3 active alert rules",
      "Delayed market data",
    ],
  },
  {
    code: "pro",
    name: "Pro",
    tagline: "For traders running a real process.",
    prices: { monthly: 29, biannual: 149, annual: 279 },
    highlighted: true,
    features: [
      "Unlimited alert rules",
      "Telegram notifications",
      "Order block & FVG detection",
      "AI performance analysis",
      "Real-time market data",
    ],
  },
  {
    code: "elite",
    name: "Elite",
    tagline: "Multi-account, multi-strategy, full history.",
    prices: { monthly: 79, biannual: 399, annual: 749 },
    features: [
      "Everything in Pro",
      "Multiple account tracking",
      "1-minute alert evaluation",
      "Full tick history exports",
      "Priority support",
    ],
  },
];

export function getPlan(code: string): Plan | undefined {
  return PLANS.find((p) => p.code === code);
}

export function planPrice(code: string, interval: BillingInterval) {
  return getPlan(code)?.prices[interval] ?? null;
}

/** Discount vs. paying monthly for the same span, as a whole percent. */
export function intervalSavingPercent(plan: Plan, interval: BillingInterval) {
  const monthly = plan.prices.monthly;
  const price = plan.prices[interval];
  if (!monthly || !price || interval === "monthly") return 0;

  const fullPrice = monthly * INTERVAL_MONTHS[interval];
  return Math.round(((fullPrice - price) / fullPrice) * 100);
}

/**
 * Period end for a subscription starting now.
 *
 * Clamps to the last day of the target month rather than letting the date
 * overflow. A naive `setMonth(+1)` on Jan 31 produces Feb 31, which JavaScript
 * silently rolls forward to Mar 3 — handing out three free days and moving the
 * renewal date off the 31st permanently. Subscribing on the 31st should bill
 * on the 28th in February, then return to the 31st.
 *
 * All arithmetic is in UTC so the result doesn't depend on server timezone.
 */
export function periodEndFor(interval: BillingInterval, from = new Date()) {
  return addMonthsClamped(from, INTERVAL_MONTHS[interval]);
}

function addMonthsClamped(from: Date, months: number) {
  const end = new Date(from);
  const day = end.getUTCDate();

  // Move to the 1st first, so changing the month can't overflow on its own.
  end.setUTCDate(1);
  end.setUTCMonth(end.getUTCMonth() + months);

  // Day 0 of the following month is the last day of this one.
  const lastDayOfMonth = new Date(
    Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0),
  ).getUTCDate();

  end.setUTCDate(Math.min(day, lastDayOfMonth));
  return end;
}

/** Period end for an admin-granted custom duration. */
export function periodEndFromDays(days: number, from = new Date()) {
  const end = new Date(from);
  end.setDate(end.getDate() + days);
  return end;
}

export const isValidInterval = (value: unknown): value is BillingInterval =>
  value === "monthly" || value === "biannual" || value === "annual";

export const isValidPlanCode = (value: unknown): value is PlanCode =>
  value === "starter" || value === "pro" || value === "elite";
