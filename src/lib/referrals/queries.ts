import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  summarizeBalance,
  type Commission,
  type PartnerBalance,
  type ReferralPartner,
  type Withdrawal,
} from "@/lib/referrals/types";

/**
 * Partner-facing reads. RLS scopes every row to the signed-in partner, so none
 * of these filter by user id themselves — the policy is the authorization.
 */

type PartnerRow = {
  id: string;
  user_id: string;
  code: string;
  status: ReferralPartner["status"];
  commission_rate: string | number;
  payout_method: string | null;
  application_note: string | null;
  admin_note: string | null;
  reviewed_at: string | null;
  created_at: string;
};

export function toPartner(row: PartnerRow): ReferralPartner {
  return {
    id: row.id,
    userId: row.user_id,
    code: row.code,
    status: row.status,
    // numeric arrives as a string over PostgREST.
    commissionRate: Number(row.commission_rate),
    payoutMethod: row.payout_method,
    applicationNote: row.application_note,
    adminNote: row.admin_note,
    reviewedAt: row.reviewed_at,
    createdAt: row.created_at,
  };
}

/** The caller's partner record, or null if they haven't applied. */
export async function getMyPartner(): Promise<ReferralPartner | null> {
  if (!isSupabaseConfigured) return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("referral_partners")
    .select("*")
    .maybeSingle();

  if (error) {
    console.error("[referrals] getMyPartner", error);
    return null;
  }
  return data ? toPartner(data as PartnerRow) : null;
}

export type PartnerDashboard = {
  partner: ReferralPartner;
  balance: PartnerBalance;
  referralCount: number;
  commissions: Commission[];
  withdrawals: Withdrawal[];
};

/**
 * Everything the partner dashboard needs, in one round of parallel reads.
 * Balance is derived from the commission ledger with the same pure function
 * the tests exercise, so what the partner sees is what the withdrawal action
 * will validate against.
 */
export async function getPartnerDashboard(
  partner: ReferralPartner,
): Promise<PartnerDashboard> {
  const supabase = await createClient();

  const [commissionsRes, withdrawalsRes, referralsRes] = await Promise.all([
    supabase
      .from("referral_commissions")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase
      .from("referral_withdrawals")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase
      .from("referrals")
      .select("id", { count: "exact", head: true }),
  ]);

  const commissions: Commission[] = (commissionsRes.data ?? []).map((row) => ({
    id: row.id,
    partnerId: row.partner_id,
    paymentId: row.payment_id,
    referredUserId: row.referred_user_id,
    sourceAmountUsd: Number(row.source_amount_usd),
    rateApplied: Number(row.rate_applied),
    amountUsd: Number(row.amount_usd),
    status: row.status,
    createdAt: row.created_at,
  }));

  const withdrawals: Withdrawal[] = (withdrawalsRes.data ?? []).map((row) => ({
    id: row.id,
    partnerId: row.partner_id,
    amountUsd: Number(row.amount_usd),
    status: row.status,
    payoutMethod: row.payout_method,
    adminNote: row.admin_note,
    payoutReference: row.payout_reference,
    paidAt: row.paid_at,
    createdAt: row.created_at,
  }));

  return {
    partner,
    balance: summarizeBalance(commissions),
    referralCount: referralsRes.count ?? 0,
    commissions,
    withdrawals,
  };
}

/** The absolute referral link a partner shares. */
export function referralLink(code: string) {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return `${base}/?ref=${code}`;
}
