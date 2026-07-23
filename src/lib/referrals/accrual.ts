import "server-only";

import type { createAdminClient } from "@/lib/supabase/admin";
import { commissionFor } from "@/lib/referrals/types";

/**
 * Commission accrual — the bridge between a payment and the referral ledger.
 *
 * Called from the two places money is confirmed under the service role: the
 * Paystack webhook and the admin manual-payment approval. Keeping it in one
 * function means the "did a referral earn from this?" logic can't drift
 * between those two paths.
 *
 * Takes an already-constructed admin client rather than making its own, so it
 * joins the caller's existing request context and is trivially testable.
 */
export async function accrueCommissionForPayment(
  supabase: ReturnType<typeof createAdminClient>,
  input: {
    paymentId: string;
    payerUserId: string;
    amountUsd: number;
  },
): Promise<{ accrued: boolean; amountUsd?: number }> {
  if (!(input.amountUsd > 0)) return { accrued: false };

  // 1. Was this payer referred by anyone?
  const { data: referral, error: refError } = await supabase
    .from("referrals")
    .select("id, partner_id")
    .eq("referred_user_id", input.payerUserId)
    .maybeSingle();

  if (refError) {
    console.error("[referrals] accrual: referral lookup", refError);
    return { accrued: false };
  }
  if (!referral) return { accrued: false };

  // 2. Is that partner currently earning? A suspended or rejected partner keeps
  //    their history but accrues nothing new.
  const { data: partner, error: partnerError } = await supabase
    .from("referral_partners")
    .select("id, status, commission_rate")
    .eq("id", referral.partner_id)
    .maybeSingle();

  if (partnerError || !partner) {
    console.error("[referrals] accrual: partner lookup", partnerError);
    return { accrued: false };
  }
  if (partner.status !== "approved") return { accrued: false };

  const rate = Number(partner.commission_rate);
  const amountUsd = commissionFor(input.amountUsd, rate);
  if (amountUsd <= 0) return { accrued: false };

  // 3. Write the commission. `payment_id` is unique, so a webhook retry or a
  //    re-run over the same payment is a no-op rather than a double credit —
  //    ignoreDuplicates turns the conflict into a silent skip.
  const { error: insertError } = await supabase
    .from("referral_commissions")
    .upsert(
      {
        partner_id: partner.id,
        referral_id: referral.id,
        payment_id: input.paymentId,
        referred_user_id: input.payerUserId,
        source_amount_usd: input.amountUsd,
        rate_applied: rate,
        amount_usd: amountUsd,
        status: "available",
      },
      { onConflict: "payment_id", ignoreDuplicates: true },
    );

  if (insertError) {
    console.error("[referrals] accrual: commission insert", insertError);
    return { accrued: false };
  }

  return { accrued: true, amountUsd };
}
