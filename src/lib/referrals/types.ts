/** Referral program domain types + pure calculations. */

export type PartnerStatus = "pending" | "approved" | "rejected" | "suspended";

export type CommissionStatus =
  | "available"
  | "reserved"
  | "paid"
  | "reversed";

export type WithdrawalStatus = "pending" | "approved" | "rejected" | "paid";

/** Minimum available balance before a partner may request a withdrawal (USD). */
export const MIN_WITHDRAWAL_USD = 50;

/** Default cut of a referred user's payment a partner earns. */
export const DEFAULT_COMMISSION_RATE = 0.2;

export type ReferralPartner = {
  id: string;
  userId: string;
  code: string;
  status: PartnerStatus;
  commissionRate: number;
  payoutMethod: string | null;
  applicationNote: string | null;
  adminNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
};

export type Commission = {
  id: string;
  partnerId: string;
  paymentId: string;
  referredUserId: string;
  sourceAmountUsd: number;
  rateApplied: number;
  amountUsd: number;
  status: CommissionStatus;
  createdAt: string;
};

export type Withdrawal = {
  id: string;
  partnerId: string;
  amountUsd: number;
  status: WithdrawalStatus;
  payoutMethod: string | null;
  adminNote: string | null;
  payoutReference: string | null;
  paidAt: string | null;
  createdAt: string;
};

/** What a partner sees on their dashboard, derived from the commission ledger. */
export type PartnerBalance = {
  /** Everything ever earned, excluding reversals. */
  lifetimeEarnedUsd: number;
  /** Withdrawable right now. */
  availableUsd: number;
  /** Locked into a pending withdrawal request. */
  reservedUsd: number;
  /** Already paid out. */
  paidUsd: number;
  /** True once `availableUsd` clears the withdrawal minimum. */
  canWithdraw: boolean;
};

/**
 * Commission a payment generates for a partner. Rounded to whole cents — the
 * ledger stores dollars, and a fractional cent would never reconcile against a
 * real payout.
 */
export function commissionFor(paymentUsd: number, rate: number): number {
  if (!(paymentUsd > 0) || !(rate > 0)) return 0;
  return Math.round(paymentUsd * rate * 100) / 100;
}

/**
 * Rolls a commission ledger into the balance figures the UI shows.
 *
 * Pure over an array, so the numbers a partner is about to request a payout
 * against are unit-testable without a database.
 */
export function summarizeBalance(
  commissions: Pick<Commission, "amountUsd" | "status">[],
): PartnerBalance {
  let lifetime = 0;
  let available = 0;
  let reserved = 0;
  let paid = 0;

  for (const c of commissions) {
    switch (c.status) {
      case "available":
        available += c.amountUsd;
        lifetime += c.amountUsd;
        break;
      case "reserved":
        reserved += c.amountUsd;
        lifetime += c.amountUsd;
        break;
      case "paid":
        paid += c.amountUsd;
        lifetime += c.amountUsd;
        break;
      case "reversed":
        // Excluded from every total — a clawed-back commission never counted.
        break;
    }
  }

  const round = (n: number) => Math.round(n * 100) / 100;
  return {
    lifetimeEarnedUsd: round(lifetime),
    availableUsd: round(available),
    reservedUsd: round(reserved),
    paidUsd: round(paid),
    canWithdraw: round(available) >= MIN_WITHDRAWAL_USD,
  };
}

/**
 * Whether a requested withdrawal amount is valid against a partner's balance.
 * Returns an error string, or null when the request is allowed.
 */
export function validateWithdrawal(
  amountUsd: number,
  balance: PartnerBalance,
): string | null {
  if (!Number.isFinite(amountUsd) || amountUsd <= 0) {
    return "Enter an amount above zero.";
  }
  if (amountUsd < MIN_WITHDRAWAL_USD) {
    return `The minimum withdrawal is $${MIN_WITHDRAWAL_USD}.`;
  }
  // Compare in cents to avoid a floating-point "greater than" on equal balances.
  if (Math.round(amountUsd * 100) > Math.round(balance.availableUsd * 100)) {
    return `You can withdraw up to $${balance.availableUsd.toFixed(2)}.`;
  }
  return null;
}
