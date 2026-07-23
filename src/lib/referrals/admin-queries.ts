import "server-only";

import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { PartnerStatus, WithdrawalStatus } from "@/lib/referrals/types";

/**
 * Admin reads for the referral program. Run as the signed-in admin, so the
 * `is_admin()` RLS policies grant the wide visibility — a guard bug can't leak
 * data, because a non-admin session still sees only its own rows.
 */

export type AdminPartnerRow = {
  id: string;
  userId: string;
  code: string;
  status: PartnerStatus;
  commissionRate: number;
  email: string | null;
  fullName: string | null;
  referralCount: number;
  lifetimeEarnedUsd: number;
  availableUsd: number;
  createdAt: string;
};

export async function listPartners(): Promise<AdminPartnerRow[]> {
  if (!isSupabaseConfigured) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("admin_partner_overview")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("[referrals] listPartners", error);
    return [];
  }

  return (data ?? []).map((row) => ({
    id: row.id,
    userId: row.user_id,
    code: row.code,
    status: row.status,
    commissionRate: Number(row.commission_rate),
    email: row.email,
    fullName: row.full_name,
    referralCount: Number(row.referral_count ?? 0),
    lifetimeEarnedUsd: Number(row.lifetime_earned_usd ?? 0),
    availableUsd: Number(row.available_usd ?? 0),
    createdAt: row.created_at,
  }));
}

export type AdminWithdrawalRow = {
  id: string;
  partnerId: string;
  partnerCode: string | null;
  partnerEmail: string | null;
  amountUsd: number;
  status: WithdrawalStatus;
  payoutMethod: string | null;
  payoutReference: string | null;
  adminNote: string | null;
  createdAt: string;
};

export async function listWithdrawals(): Promise<AdminWithdrawalRow[]> {
  if (!isSupabaseConfigured) return [];

  const supabase = await createClient();
  // Join to the partner + profile so the admin sees who they're paying without
  // a second lookup. The embedded selects rely on the FK relationships.
  const { data, error } = await supabase
    .from("referral_withdrawals")
    .select(
      "id, partner_id, amount_usd, status, payout_method, payout_reference, admin_note, created_at, referral_partners(code, profiles:user_id(email))",
    )
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    console.error("[referrals] listWithdrawals", error);
    return [];
  }

  return (data ?? []).map((row) => {
    // PostgREST returns embedded relations as a nested object (or array).
    const partner = pickOne(row.referral_partners) as
      | { code?: string; profiles?: unknown }
      | null;
    const profile = partner ? (pickOne(partner.profiles) as { email?: string } | null) : null;

    return {
      id: row.id,
      partnerId: row.partner_id,
      partnerCode: partner?.code ?? null,
      partnerEmail: profile?.email ?? null,
      amountUsd: Number(row.amount_usd),
      status: row.status,
      payoutMethod: row.payout_method,
      payoutReference: row.payout_reference,
      adminNote: row.admin_note,
      createdAt: row.created_at,
    };
  });
}

/** Embedded relations may arrive as an object or a one-element array. */
function pickOne(value: unknown): unknown {
  return Array.isArray(value) ? (value[0] ?? null) : (value ?? null);
}
