"use server";

import { revalidatePath } from "next/cache";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateUniqueCode } from "@/lib/referrals/code";
import {
  MIN_WITHDRAWAL_USD,
  summarizeBalance,
  validateWithdrawal,
  type Commission,
} from "@/lib/referrals/types";

/**
 * Partner-facing write paths: apply to the program, update payout method,
 * request a withdrawal. Each is a public POST endpoint once deployed, so each
 * re-checks the caller rather than trusting the UI that rendered the form.
 */

export type PartnerActionState = { error: string | null; message: string | null };

/**
 * Apply to become a referral partner.
 *
 * Creates the row in `pending`. The code is generated now (so the partner has a
 * stable identifier immediately) but earns nothing until an admin flips the
 * status to `approved`. The code is written under the service role because the
 * client can't be trusted to guarantee its uniqueness.
 */
export async function applyForReferralPartner(
  _prev: PartnerActionState,
  formData: FormData,
): Promise<PartnerActionState> {
  const user = await getCurrentUser();
  if (!user) return { error: "You must be signed in.", message: null };

  const supabase = await createClient();

  // Already applied? Don't create a second row (the unique constraint would
  // reject it anyway, but this gives a clean message).
  const { data: existing } = await supabase
    .from("referral_partners")
    .select("id, status")
    .maybeSingle();
  if (existing) {
    return { error: "You've already applied to the program.", message: null };
  }

  const code = await generateUniqueCode();

  // Insert under the service role: it owns code generation and must set the
  // code column, which the partner has no write path to.
  const admin = createAdminClient();
  const { error } = await admin.from("referral_partners").insert({
    user_id: user.id,
    code,
    status: "pending",
    payout_method: str(formData.get("payoutMethod")) || null,
    application_note: str(formData.get("applicationNote")) || null,
  });

  if (error) {
    console.error("[referrals] applyForReferralPartner", error);
    return { error: "Could not submit your application.", message: null };
  }

  revalidatePath("/referrals");
  return {
    error: null,
    message: "Application submitted. You'll earn once an admin approves you.",
  };
}

/** Update the payout details on the caller's own partner record. */
export async function updatePayoutMethod(
  _prev: PartnerActionState,
  formData: FormData,
): Promise<PartnerActionState> {
  const user = await getCurrentUser();
  if (!user) return { error: "You must be signed in.", message: null };

  const payoutMethod = str(formData.get("payoutMethod"));
  if (!payoutMethod) {
    return { error: "Enter where you'd like to be paid.", message: null };
  }

  const supabase = await createClient();
  // RLS "partners: update own payout" pins this to the caller's row.
  const { error } = await supabase
    .from("referral_partners")
    .update({ payout_method: payoutMethod })
    .eq("user_id", user.id);

  if (error) {
    console.error("[referrals] updatePayoutMethod", error);
    return { error: "Could not save your payout details.", message: null };
  }

  revalidatePath("/referrals");
  return { error: null, message: "Payout details saved." };
}

/**
 * Request a withdrawal.
 *
 * The balance is recomputed here from the ledger — never taken from the form —
 * and the requested amount is validated against it before the row is written.
 * A partner posting a doctored "available" figure gets rejected by the same
 * `validateWithdrawal` the UI uses.
 */
export async function requestWithdrawal(
  _prev: PartnerActionState,
  formData: FormData,
): Promise<PartnerActionState> {
  const user = await getCurrentUser();
  if (!user) return { error: "You must be signed in.", message: null };

  const amountUsd = Number(formData.get("amountUsd"));
  const supabase = await createClient();

  const { data: partner, error: partnerError } = await supabase
    .from("referral_partners")
    .select("id, status, payout_method")
    .maybeSingle();

  if (partnerError || !partner) {
    return { error: "You're not a referral partner.", message: null };
  }
  if (partner.status !== "approved") {
    return { error: "Your partner account isn't active.", message: null };
  }

  // Recompute the real balance from the ledger.
  const { data: commissionRows } = await supabase
    .from("referral_commissions")
    .select("amount_usd, status");

  const balance = summarizeBalance(
    (commissionRows ?? []).map((row) => ({
      amountUsd: Number(row.amount_usd),
      status: row.status,
    })) as Pick<Commission, "amountUsd" | "status">[],
  );

  const validationError = validateWithdrawal(amountUsd, balance);
  if (validationError) return { error: validationError, message: null };

  // A second pending request would let a partner reserve more than they have.
  const { data: pending } = await supabase
    .from("referral_withdrawals")
    .select("id")
    .in("status", ["pending", "approved"])
    .limit(1);
  if (pending && pending.length > 0) {
    return {
      error: "You already have a withdrawal in progress.",
      message: null,
    };
  }

  const { error } = await supabase.from("referral_withdrawals").insert({
    partner_id: partner.id,
    amount_usd: amountUsd,
    payout_method: partner.payout_method,
    status: "pending",
  });

  if (error) {
    console.error("[referrals] requestWithdrawal", error);
    return { error: "Could not submit your withdrawal.", message: null };
  }

  revalidatePath("/referrals");
  return {
    error: null,
    message: `Withdrawal of $${amountUsd.toFixed(2)} requested. An admin will review it.`,
  };
}

/** Exposed so the UI can show the same floor the action enforces. */
export const withdrawalMinimum = MIN_WITHDRAWAL_USD;

function str(value: FormDataEntryValue | null) {
  return typeof value === "string" ? value.trim() : "";
}
