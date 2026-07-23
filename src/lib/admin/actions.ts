"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin/guard";
import {
  INTERVAL_MONTHS,
  isValidInterval,
  isValidPlanCode,
  periodEndFromDays,
} from "@/lib/billing/plans";
import { buildReference } from "@/lib/billing/paystack";
import { accrueCommissionForPayment } from "@/lib/referrals/accrual";

/**
 * Admin write paths.
 *
 * Every function here starts with `requireAdmin()` — a Server Action is a
 * public POST endpoint, and being unreachable from the UI is not access
 * control. Every one also writes an audit row: partial approvals and
 * hand-granted durations are exactly the decisions someone will need
 * explained months later.
 */

export type ApprovalState = { error: string | null; message: string | null };

/**
 * Approves a manual USD payment.
 *
 * The admin sets both the amount actually received and the number of days to
 * grant, independently of the plan's list price and interval. That is the
 * whole point of this flow: a user who wired $240 against a $279 annual plan
 * gets a real decision recorded, not a silent full grant or a rejection.
 */
export async function approveManualPayment(
  _prev: ApprovalState,
  formData: FormData,
): Promise<ApprovalState> {
  const admin = await requireAdmin();

  const requestId = str(formData.get("requestId"));
  const approvedAmount = Number(formData.get("approvedAmountUsd"));
  const grantedDays = Number(formData.get("grantedDays"));
  const adminNote = str(formData.get("adminNote"));

  if (!requestId) return { error: "Missing request.", message: null };
  if (!Number.isFinite(approvedAmount) || approvedAmount < 0) {
    return { error: "Approved amount must be zero or more.", message: null };
  }
  if (!Number.isInteger(grantedDays) || grantedDays <= 0 || grantedDays > 1095) {
    return { error: "Granted days must be between 1 and 1095.", message: null };
  }

  const supabase = createAdminClient();

  const { data: request, error: loadError } = await supabase
    .from("manual_payment_requests")
    .select("*")
    .eq("id", requestId)
    .maybeSingle();

  if (loadError || !request) {
    return { error: "Request not found.", message: null };
  }
  // Re-approving would extend the subscription a second time.
  if (request.status !== "pending") {
    return { error: `Already ${request.status}.`, message: null };
  }

  const planCode = request.plan_code;
  const interval = request.interval;
  if (!isValidPlanCode(planCode) || !isValidInterval(interval)) {
    return { error: "Request references an unknown plan.", message: null };
  }

  const now = new Date();
  const periodEnd = periodEndFromDays(grantedDays, now);

  // 1. Ledger entry. Manual payments are already in USD, so the FX rate is 1
  //    and the minor-unit figure is cents — the same shape as a card payment,
  //    which keeps revenue reporting a single query.
  const { data: payment, error: paymentError } = await supabase
    .from("payments")
    .insert({
      user_id: request.user_id,
      provider: "manual_usd",
      provider_reference: `manual_${buildReference(request.user_id)}`,
      status: "succeeded",
      amount_minor: Math.round(approvedAmount * 100),
      currency: "USD",
      fx_rate_to_usd: 1,
      amount_usd: approvedAmount,
      paid_at: now.toISOString(),
      raw: {
        manual_request_id: requestId,
        claimed_amount_usd: Number(request.claimed_amount_usd),
        claimed_reference: request.claimed_reference,
        granted_days: grantedDays,
      },
    })
    // Need the id so a referral commission can point at this payment.
    .select("id")
    .single();

  if (paymentError || !payment) {
    console.error("[admin] manual payment insert", paymentError);
    return { error: "Could not record the payment.", message: null };
  }

  // 2. Grant access.
  const { error: subError } = await supabase.from("subscriptions").upsert(
    {
      user_id: request.user_id,
      plan_code: planCode,
      interval,
      status: "active",
      provider: "manual_usd",
      current_period_start: now.toISOString(),
      current_period_end: periodEnd.toISOString(),
      amount_paid_usd: approvedAmount,
      cancel_at_period_end: true,
      updated_at: now.toISOString(),
    },
    { onConflict: "user_id" },
  );

  if (subError) {
    console.error("[admin] manual subscription upsert", subError);
    return { error: "Could not grant the subscription.", message: null };
  }

  // A manual payment counts toward referral commissions exactly like a card
  // payment — same function, so the two paths can't diverge. Non-fatal: a
  // failure here shouldn't undo a grant the admin already approved.
  await accrueCommissionForPayment(supabase, {
    paymentId: payment.id,
    payerUserId: request.user_id,
    amountUsd: approvedAmount,
  });

  // 3. Close the request.
  await supabase
    .from("manual_payment_requests")
    .update({
      status: "approved",
      reviewed_by: admin.id,
      reviewed_at: now.toISOString(),
      admin_note: adminNote || null,
      approved_amount_usd: approvedAmount,
      granted_days: grantedDays,
    })
    .eq("id", requestId);

  await writeAudit(supabase, admin, "manual_payment.approved", request.user_id, {
    request_id: requestId,
    plan_code: planCode,
    interval,
    claimed_amount_usd: Number(request.claimed_amount_usd),
    approved_amount_usd: approvedAmount,
    // The discrepancy is the thing worth being able to search for later.
    shortfall_usd: Number(request.claimed_amount_usd) - approvedAmount,
    granted_days: grantedDays,
    period_end: periodEnd.toISOString(),
    note: adminNote || null,
  });

  revalidatePath("/admin");
  return {
    error: null,
    message: `Granted ${planCode} for ${grantedDays} days at $${approvedAmount}.`,
  };
}

export async function rejectManualPayment(formData: FormData) {
  const admin = await requireAdmin();
  const requestId = str(formData.get("requestId"));
  const adminNote = str(formData.get("adminNote"));
  if (!requestId) return;

  const supabase = createAdminClient();

  const { data: request } = await supabase
    .from("manual_payment_requests")
    .select("user_id, status")
    .eq("id", requestId)
    .maybeSingle();

  if (!request || request.status !== "pending") return;

  await supabase
    .from("manual_payment_requests")
    .update({
      status: "rejected",
      reviewed_by: admin.id,
      reviewed_at: new Date().toISOString(),
      admin_note: adminNote || null,
    })
    .eq("id", requestId);

  await writeAudit(supabase, admin, "manual_payment.rejected", request.user_id, {
    request_id: requestId,
    note: adminNote || null,
  });

  revalidatePath("/admin");
}

/**
 * Directly adjusts a user's subscription — comps, extensions, corrections.
 *
 * Separate from the manual-payment flow because the intent differs: this
 * records no money changing hands, so it writes no payment row.
 */
export async function overrideSubscription(
  _prev: ApprovalState,
  formData: FormData,
): Promise<ApprovalState> {
  const admin = await requireAdmin();

  const userId = str(formData.get("userId"));
  const planCode = str(formData.get("planCode"));
  const interval = str(formData.get("interval"));
  const days = Number(formData.get("days"));
  const reason = str(formData.get("reason"));

  if (!userId) return { error: "Missing user.", message: null };
  if (!isValidPlanCode(planCode) || !isValidInterval(interval)) {
    return { error: "Pick a plan and interval.", message: null };
  }
  if (!Number.isInteger(days) || days <= 0 || days > 1095) {
    return { error: "Days must be between 1 and 1095.", message: null };
  }
  // An unexplained comp is the thing that's impossible to reconstruct later.
  if (!reason) return { error: "A reason is required.", message: null };

  const now = new Date();
  const periodEnd = periodEndFromDays(days, now);
  const supabase = createAdminClient();

  const { error } = await supabase.from("subscriptions").upsert(
    {
      user_id: userId,
      plan_code: planCode,
      interval,
      status: "active",
      provider: "manual_usd",
      current_period_start: now.toISOString(),
      current_period_end: periodEnd.toISOString(),
      amount_paid_usd: 0,
      cancel_at_period_end: true,
      updated_at: now.toISOString(),
    },
    { onConflict: "user_id" },
  );

  if (error) {
    console.error("[admin] overrideSubscription", error);
    return { error: "Could not apply the override.", message: null };
  }

  await writeAudit(supabase, admin, "subscription.override", userId, {
    plan_code: planCode,
    interval,
    days,
    months_equivalent: (days / 30).toFixed(1),
    list_months: INTERVAL_MONTHS[interval],
    period_end: periodEnd.toISOString(),
    reason,
  });

  revalidatePath("/admin");
  return {
    error: null,
    message: `${planCode} granted for ${days} days.`,
  };
}

async function writeAudit(
  supabase: ReturnType<typeof createAdminClient>,
  admin: { id: string; email: string },
  action: string,
  targetUserId: string,
  detail: Record<string, unknown>,
) {
  const { error } = await supabase.from("admin_audit_log").insert({
    actor_id: admin.id,
    // Denormalized so the log stays readable if the admin account is deleted.
    actor_email: admin.email,
    action,
    target_user_id: targetUserId,
    detail,
  });
  if (error) console.error("[admin] audit write failed", error);
}

function str(value: FormDataEntryValue | null) {
  return typeof value === "string" ? value.trim() : "";
}
