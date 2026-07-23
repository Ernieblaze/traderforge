"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  buildReference,
  initializeTransaction,
  isPaystackConfigured,
  usdToMinorUnits,
  PAYSTACK_CURRENCY,
  USD_TO_LOCAL_RATE,
} from "@/lib/billing/paystack";
import {
  isValidInterval,
  isValidPlanCode,
  planPrice,
} from "@/lib/billing/plans";

export type CheckoutState = { error: string | null };

/**
 * Starts a Paystack checkout.
 *
 * The price is looked up server-side from the plan catalog — never taken from
 * the form. A posted amount is a number the user controls, and trusting it is
 * how you sell an annual plan for a dollar.
 */
export async function startPaystackCheckout(
  _prev: CheckoutState,
  formData: FormData,
): Promise<CheckoutState> {
  const user = await getCurrentUser();
  if (!user?.email) return { error: "You must be signed in." };
  if (!isPaystackConfigured) {
    return { error: "Card payments aren't configured yet." };
  }

  const planCode = String(formData.get("planCode") ?? "");
  const interval = String(formData.get("interval") ?? "");

  if (!isValidPlanCode(planCode) || !isValidInterval(interval)) {
    return { error: "Unknown plan." };
  }

  const amountUsd = planPrice(planCode, interval);
  if (amountUsd === null || amountUsd <= 0) {
    return { error: "That plan isn't purchasable." };
  }

  const reference = buildReference(user.id);
  const origin = await requestOrigin();

  // Record the intent before redirecting. If the user pays and the webhook
  // arrives before they return, the row already exists to be updated — and if
  // they abandon checkout there's a `pending` row explaining the gap.
  const admin = createAdminClient();
  const { error: insertError } = await admin.from("payments").insert({
    user_id: user.id,
    provider: "paystack",
    provider_reference: reference,
    status: "pending",
    amount_minor: usdToMinorUnits(amountUsd),
    currency: PAYSTACK_CURRENCY,
    fx_rate_to_usd: USD_TO_LOCAL_RATE,
    amount_usd: amountUsd,
    raw: { plan_code: planCode, interval },
  });

  if (insertError) {
    console.error("[billing] pending payment insert", insertError);
    return { error: "Could not start checkout." };
  }

  const result = await initializeTransaction({
    email: user.email,
    amountUsd,
    reference,
    callbackUrl: `${origin}/billing?reference=${reference}`,
    // Echoed back on the webhook — this is how the handler knows who paid for
    // what without trusting anything the browser sends.
    metadata: { user_id: user.id, plan_code: planCode, interval },
  });

  if (!result.ok) return { error: result.error };

  // redirect() throws, so it must sit outside any try/catch.
  redirect(result.authorizationUrl);
}

export type ManualRequestState = { error: string | null; submitted: boolean };

/**
 * Submits a manual USD payment for admin review.
 *
 * Nothing is granted here. The row is a claim; an admin verifies the transfer
 * out-of-band and approves it, at which point the subscription is created.
 */
export async function submitManualPayment(
  _prev: ManualRequestState,
  formData: FormData,
): Promise<ManualRequestState> {
  const user = await getCurrentUser();
  if (!user) return { error: "You must be signed in.", submitted: false };

  const planCode = String(formData.get("planCode") ?? "");
  const interval = String(formData.get("interval") ?? "");
  const claimed = Number(formData.get("claimedAmountUsd"));

  if (!isValidPlanCode(planCode) || !isValidInterval(interval)) {
    return { error: "Pick a plan and billing period.", submitted: false };
  }
  if (!Number.isFinite(claimed) || claimed <= 0) {
    return { error: "Enter the amount you sent.", submitted: false };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("manual_payment_requests").insert({
    user_id: user.id,
    plan_code: planCode,
    interval,
    claimed_amount_usd: claimed,
    claimed_reference: str(formData.get("claimedReference")) || null,
    note: str(formData.get("note")) || null,
  });

  if (error) {
    console.error("[billing] submitManualPayment", error);
    return { error: "Could not submit your request.", submitted: false };
  }

  revalidatePath("/billing");
  return { error: null, submitted: true };
}

async function requestOrigin() {
  const h = await headers();
  const forwardedHost = h.get("x-forwarded-host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  if (forwardedHost) return `${proto}://${forwardedHost}`;
  return h.get("origin") ?? process.env.NEXT_PUBLIC_SITE_URL!;
}

function str(value: FormDataEntryValue | null) {
  return typeof value === "string" ? value.trim() : "";
}
