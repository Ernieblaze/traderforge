import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  minorUnitsToUsd,
  verifyWebhookSignature,
  USD_TO_LOCAL_RATE,
} from "@/lib/billing/paystack";
import {
  isValidInterval,
  isValidPlanCode,
  periodEndFor,
} from "@/lib/billing/plans";
import { accrueCommissionForPayment } from "@/lib/referrals/accrual";

/**
 * Paystack webhook.
 *
 * This endpoint grants paid access, so it is the highest-value target in the
 * app. Three rules it follows:
 *
 *  1. **Verify the signature against the raw body, before parsing.** Reading
 *     `request.json()` and re-stringifying would change the bytes and break
 *     the MAC — worse, a handler that "fixes" that by skipping verification
 *     lets anyone POST themselves a subscription.
 *  2. **Trust only `metadata`, never the client.** The user id and plan come
 *     from data Paystack echoes back from our own initialize call.
 *  3. **Re-derive the amount from Paystack's payload**, not from what we
 *     expected to charge.
 *
 * Always returns 200 once the signature is valid — Paystack retries non-2xx,
 * and retrying a payload we've already processed achieves nothing.
 */
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  // Raw text, not .json() — the signature is over these exact bytes.
  const rawBody = await request.text();
  const signature = request.headers.get("x-paystack-signature");

  if (!verifyWebhookSignature(rawBody, signature)) {
    console.warn("[paystack webhook] invalid signature");
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  let event: PaystackEvent;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Malformed body." }, { status: 400 });
  }

  // Only successful charges grant access. Everything else is acknowledged so
  // Paystack stops retrying, but changes nothing.
  if (event.event !== "charge.success") {
    return NextResponse.json({ received: true, ignored: event.event });
  }

  const data = event.data;
  const metadata = data.metadata ?? {};
  const userId = metadata.user_id;
  const planCode = metadata.plan_code;
  const interval = metadata.interval;

  if (!userId || !isValidPlanCode(planCode) || !isValidInterval(interval)) {
    console.error("[paystack webhook] missing/invalid metadata", metadata);
    return NextResponse.json({ received: true, error: "Bad metadata." });
  }

  const supabase = createAdminClient();

  // Idempotency. Paystack retries, and the callback page verifies too, so the
  // same reference can arrive more than once. The unique constraint on
  // provider_reference backs this up if two requests race past the check.
  const { data: existing } = await supabase
    .from("payments")
    .select("id, status")
    .eq("provider_reference", data.reference)
    .maybeSingle();

  if (existing?.status === "succeeded") {
    return NextResponse.json({ received: true, duplicate: true });
  }

  const amountUsd = minorUnitsToUsd(data.amount);
  const paidAt = data.paid_at ?? new Date().toISOString();

  const { data: payment, error: paymentError } = await supabase
    .from("payments")
    .upsert(
      {
        user_id: userId,
        provider: "paystack",
        provider_reference: data.reference,
        status: "succeeded",
        amount_minor: data.amount,
        currency: data.currency,
        fx_rate_to_usd: USD_TO_LOCAL_RATE,
        amount_usd: amountUsd,
        paid_at: paidAt,
        raw: data as unknown as Record<string, unknown>,
      },
      { onConflict: "provider_reference" },
    )
    // Need the row id to attach a referral commission to it.
    .select("id")
    .single();

  if (paymentError || !payment) {
    console.error("[paystack webhook] payment upsert", paymentError);
    // 500 here is correct: we want Paystack to retry, because the money moved
    // but we failed to record it.
    return NextResponse.json({ error: "Ledger write failed." }, { status: 500 });
  }

  const now = new Date();
  const { error: subError } = await supabase.from("subscriptions").upsert(
    {
      user_id: userId,
      plan_code: planCode,
      interval,
      status: "active",
      provider: "paystack",
      current_period_start: now.toISOString(),
      current_period_end: periodEndFor(interval, now).toISOString(),
      amount_paid_usd: amountUsd,
      cancel_at_period_end: false,
      updated_at: now.toISOString(),
    },
    { onConflict: "user_id" },
  );

  if (subError) {
    console.error("[paystack webhook] subscription upsert", subError);
    return NextResponse.json({ error: "Grant failed." }, { status: 500 });
  }

  // Credit a referral partner if this payer was referred. Deliberately after
  // the grant and non-fatal: the payment and subscription are the source of
  // truth, and a commission-accrual hiccup must never make Paystack retry a
  // charge we've already honored. The unique payment_id makes a later re-run
  // safe to reconcile.
  await accrueCommissionForPayment(supabase, {
    paymentId: payment.id,
    payerUserId: userId,
    amountUsd,
  });

  return NextResponse.json({ received: true, granted: planCode });
}

type PaystackEvent = {
  event: string;
  data: {
    reference: string;
    amount: number;
    currency: string;
    status: string;
    paid_at: string | null;
    customer?: { email?: string };
    metadata?: Record<string, string>;
  };
};
