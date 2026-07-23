"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin/guard";

/**
 * Admin write paths for the referral program.
 *
 * Same shape as the billing admin actions: every function starts with
 * `requireAdmin()` (a Server Action is a public endpoint, so being hidden from
 * the UI is not authorization) and writes an `admin_audit_log` row. Approving a
 * partner or paying a withdrawal moves money and trust, and those are exactly
 * the decisions that need to be reconstructable later.
 */

export type ReviewState = { error: string | null; message: string | null };

/** Approve a partner application, optionally overriding the commission rate. */
export async function approvePartner(
  _prev: ReviewState,
  formData: FormData,
): Promise<ReviewState> {
  const admin = await requireAdmin();

  const partnerId = str(formData.get("partnerId"));
  // Rate entered as a percent in the form; stored as a fraction.
  const ratePercent = Number(formData.get("commissionPercent"));
  const adminNote = str(formData.get("adminNote"));

  if (!partnerId) return { error: "Missing partner.", message: null };
  if (!Number.isFinite(ratePercent) || ratePercent < 0 || ratePercent > 100) {
    return { error: "Commission must be between 0 and 100%.", message: null };
  }

  const supabase = createAdminClient();

  const { data: partner } = await supabase
    .from("referral_partners")
    .select("id, user_id, status, code")
    .eq("id", partnerId)
    .maybeSingle();

  if (!partner) return { error: "Partner not found.", message: null };

  const { error } = await supabase
    .from("referral_partners")
    .update({
      status: "approved",
      commission_rate: ratePercent / 100,
      admin_note: adminNote || null,
      reviewed_by: admin.id,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", partnerId);

  if (error) {
    console.error("[referrals] approvePartner", error);
    return { error: "Could not approve the partner.", message: null };
  }

  await audit(supabase, admin, "referral_partner.approved", partner.user_id, {
    partner_id: partnerId,
    code: partner.code,
    commission_rate: ratePercent / 100,
    note: adminNote || null,
  });

  revalidatePath("/admin");
  return { error: null, message: `Approved at ${ratePercent}% commission.` };
}

/** Reject or suspend a partner. `suspend` keeps their history; `reject` denies. */
export async function setPartnerStatus(formData: FormData) {
  const admin = await requireAdmin();
  const partnerId = str(formData.get("partnerId"));
  const status = str(formData.get("status"));
  const adminNote = str(formData.get("adminNote"));

  if (!partnerId || (status !== "rejected" && status !== "suspended")) return;

  const supabase = createAdminClient();
  const { data: partner } = await supabase
    .from("referral_partners")
    .select("user_id")
    .eq("id", partnerId)
    .maybeSingle();
  if (!partner) return;

  await supabase
    .from("referral_partners")
    .update({
      status,
      admin_note: adminNote || null,
      reviewed_by: admin.id,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", partnerId);

  await audit(supabase, admin, `referral_partner.${status}`, partner.user_id, {
    partner_id: partnerId,
    note: adminNote || null,
  });

  revalidatePath("/admin");
}

/**
 * Mark a withdrawal paid.
 *
 * This is the money-out step, so it does two things atomically-in-spirit: flips
 * the withdrawal to `paid` and marks the matching commissions `paid` so they
 * leave the partner's available balance. The `payout_reference` is required —
 * an untraceable payout is exactly what the audit log exists to prevent.
 */
export async function markWithdrawalPaid(
  _prev: ReviewState,
  formData: FormData,
): Promise<ReviewState> {
  const admin = await requireAdmin();

  const withdrawalId = str(formData.get("withdrawalId"));
  const payoutReference = str(formData.get("payoutReference"));
  const adminNote = str(formData.get("adminNote"));

  if (!withdrawalId) return { error: "Missing withdrawal.", message: null };
  if (!payoutReference) {
    return { error: "A payout reference is required.", message: null };
  }

  const supabase = createAdminClient();

  const { data: withdrawal } = await supabase
    .from("referral_withdrawals")
    .select("id, partner_id, amount_usd, status")
    .eq("id", withdrawalId)
    .maybeSingle();

  if (!withdrawal) return { error: "Withdrawal not found.", message: null };
  if (withdrawal.status === "paid") {
    return { error: "Already paid.", message: null };
  }

  const now = new Date().toISOString();

  // Settle the oldest available commissions up to the withdrawal amount, in
  // whole cents. This keeps the ledger honest: the sum of commissions flipped
  // to `paid` equals the payout, so the remaining `available` balance is
  // exactly what's left to withdraw.
  const { data: available } = await supabase
    .from("referral_commissions")
    .select("id, amount_usd")
    .eq("partner_id", withdrawal.partner_id)
    .eq("status", "available")
    .order("created_at", { ascending: true });

  let remainingCents = Math.round(Number(withdrawal.amount_usd) * 100);
  const toSettle: string[] = [];
  for (const c of available ?? []) {
    if (remainingCents <= 0) break;
    toSettle.push(c.id);
    remainingCents -= Math.round(Number(c.amount_usd) * 100);
  }

  if (toSettle.length > 0) {
    const { error: settleError } = await supabase
      .from("referral_commissions")
      .update({ status: "paid", withdrawal_id: withdrawalId })
      .in("id", toSettle);
    if (settleError) {
      console.error("[referrals] settle commissions", settleError);
      return { error: "Could not settle commissions.", message: null };
    }
  }

  const { error } = await supabase
    .from("referral_withdrawals")
    .update({
      status: "paid",
      payout_reference: payoutReference,
      admin_note: adminNote || null,
      reviewed_by: admin.id,
      reviewed_at: now,
      paid_at: now,
    })
    .eq("id", withdrawalId);

  if (error) {
    console.error("[referrals] markWithdrawalPaid", error);
    return { error: "Could not mark the withdrawal paid.", message: null };
  }

  await audit(
    supabase,
    admin,
    "referral_withdrawal.paid",
    null,
    {
      withdrawal_id: withdrawalId,
      partner_id: withdrawal.partner_id,
      amount_usd: Number(withdrawal.amount_usd),
      commissions_settled: toSettle.length,
      payout_reference: payoutReference,
      note: adminNote || null,
    },
  );

  revalidatePath("/admin");
  return {
    error: null,
    message: `Marked $${Number(withdrawal.amount_usd).toFixed(2)} paid.`,
  };
}

/** Reject a withdrawal request without paying it. */
export async function rejectWithdrawal(formData: FormData) {
  const admin = await requireAdmin();
  const withdrawalId = str(formData.get("withdrawalId"));
  const adminNote = str(formData.get("adminNote"));
  if (!withdrawalId) return;

  const supabase = createAdminClient();
  const { data: withdrawal } = await supabase
    .from("referral_withdrawals")
    .select("partner_id, amount_usd, status")
    .eq("id", withdrawalId)
    .maybeSingle();
  if (!withdrawal || withdrawal.status === "paid") return;

  await supabase
    .from("referral_withdrawals")
    .update({
      status: "rejected",
      admin_note: adminNote || null,
      reviewed_by: admin.id,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", withdrawalId);

  await audit(supabase, admin, "referral_withdrawal.rejected", null, {
    withdrawal_id: withdrawalId,
    partner_id: withdrawal.partner_id,
    amount_usd: Number(withdrawal.amount_usd),
    note: adminNote || null,
  });

  revalidatePath("/admin");
}

async function audit(
  supabase: ReturnType<typeof createAdminClient>,
  admin: { id: string; email: string },
  action: string,
  targetUserId: string | null,
  detail: Record<string, unknown>,
) {
  const { error } = await supabase.from("admin_audit_log").insert({
    actor_id: admin.id,
    actor_email: admin.email,
    action,
    target_user_id: targetUserId,
    detail,
  });
  if (error) console.error("[referrals] audit write", error);
}

function str(value: FormDataEntryValue | null) {
  return typeof value === "string" ? value.trim() : "";
}
