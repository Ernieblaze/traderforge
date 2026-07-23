import "server-only";

import crypto from "node:crypto";

/**
 * Paystack client.
 *
 * Two things here are load-bearing and easy to get subtly wrong:
 *
 *  1. **Amounts are integers in the currency's minor unit.** Paystack charges
 *     kobo, not naira. Sending 2900 when you meant ₦29.00 overcharges by 100x.
 *  2. **Webhook signatures are HMAC-SHA512 over the RAW request body.** Any
 *     re-serialization of the JSON changes the bytes and breaks the MAC.
 */

const SECRET_KEY = process.env.PAYSTACK_SECRET_KEY;
const API_BASE = "https://api.paystack.co";

export const isPaystackConfigured = Boolean(SECRET_KEY);

/**
 * Settlement currency. Paystack accounts are country-scoped; NGN is the
 * common case. USD-denominated plans are converted at `USD_TO_LOCAL_RATE`.
 */
export const PAYSTACK_CURRENCY = process.env.PAYSTACK_CURRENCY ?? "NGN";

/**
 * USD → settlement-currency rate.
 *
 * A configured constant on purpose. A live FX feed inside the checkout path
 * would mean the price a user sees can differ from the price they're charged
 * a second later, and every reconciliation would need the historical rate
 * anyway — which is why the rate used is written onto each payment row.
 * Revisit this when volume justifies a rate provider with quote locking.
 */
export const USD_TO_LOCAL_RATE = Number(
  process.env.PAYSTACK_USD_RATE ?? (PAYSTACK_CURRENCY === "NGN" ? 1600 : 1),
);

/** USD (major) → settlement currency (minor units), as an integer. */
export function usdToMinorUnits(amountUsd: number): number {
  return Math.round(amountUsd * USD_TO_LOCAL_RATE * 100);
}

/** Settlement currency (minor units) → USD, for the ledger. */
export function minorUnitsToUsd(amountMinor: number, rate = USD_TO_LOCAL_RATE) {
  return Number((amountMinor / 100 / rate).toFixed(2));
}

export type InitializeResult =
  | { ok: true; authorizationUrl: string; reference: string }
  | { ok: false; error: string };

/**
 * Creates a transaction and returns the hosted checkout URL.
 *
 * `metadata` is echoed back on the webhook, which is how the handler knows
 * which user and plan a payment belongs to without trusting the client.
 */
export async function initializeTransaction(params: {
  email: string;
  amountUsd: number;
  reference: string;
  callbackUrl: string;
  metadata: Record<string, string>;
}): Promise<InitializeResult> {
  if (!SECRET_KEY) {
    return { ok: false, error: "Paystack is not configured." };
  }

  try {
    const response = await fetch(`${API_BASE}/transaction/initialize`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${SECRET_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: params.email,
        amount: usdToMinorUnits(params.amountUsd),
        currency: PAYSTACK_CURRENCY,
        reference: params.reference,
        callback_url: params.callbackUrl,
        metadata: params.metadata,
      }),
      signal: AbortSignal.timeout(15_000),
    });

    const body = await response.json();

    if (!response.ok || !body?.status) {
      console.error("[paystack] initialize failed", body);
      return {
        ok: false,
        error: body?.message ?? "Paystack rejected the transaction.",
      };
    }

    return {
      ok: true,
      authorizationUrl: body.data.authorization_url,
      reference: body.data.reference,
    };
  } catch (error) {
    console.error("[paystack] initialize threw", error);
    return { ok: false, error: "Could not reach Paystack." };
  }
}

/**
 * Verifies a transaction server-side.
 *
 * The webhook is the source of truth, but the browser also returns to a
 * callback URL — verifying there lets the UI confirm immediately instead of
 * showing "pending" until the webhook lands.
 */
export async function verifyTransaction(reference: string) {
  if (!SECRET_KEY) return null;

  try {
    const response = await fetch(
      `${API_BASE}/transaction/verify/${encodeURIComponent(reference)}`,
      {
        headers: { Authorization: `Bearer ${SECRET_KEY}` },
        signal: AbortSignal.timeout(15_000),
      },
    );
    const body = await response.json();
    if (!response.ok || !body?.status) return null;
    return body.data as PaystackTransaction;
  } catch (error) {
    console.error("[paystack] verify threw", error);
    return null;
  }
}

export type PaystackTransaction = {
  id: number;
  reference: string;
  status: string;
  amount: number;
  currency: string;
  paid_at: string | null;
  customer: { email: string };
  metadata: Record<string, string> | null;
};

/**
 * Validates the `x-paystack-signature` header.
 *
 * Must be given the **raw** body string exactly as received. Uses a
 * constant-time comparison so the check can't be probed byte-by-byte via
 * response timing.
 */
export function verifyWebhookSignature(
  rawBody: string,
  signature: string | null,
): boolean {
  if (!SECRET_KEY || !signature) return false;

  const expected = crypto
    .createHmac("sha512", SECRET_KEY)
    .update(rawBody, "utf8")
    .digest("hex");

  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  // timingSafeEqual throws on length mismatch, so check that first.
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/** Namespaced, unique transaction reference. */
export function buildReference(userId: string) {
  return `tf_${userId.slice(0, 8)}_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
}
