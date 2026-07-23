import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { BillingInterval, PlanCode } from "@/lib/billing/plans";

export type SubscriptionStatus =
  | "trialing"
  | "active"
  | "past_due"
  | "canceled"
  | "expired";

export type Subscription = {
  id: string;
  planCode: PlanCode;
  interval: BillingInterval;
  status: SubscriptionStatus;
  provider: "paystack" | "manual_usd";
  currentPeriodStart: string;
  currentPeriodEnd: string;
  amountPaidUsd: number;
  cancelAtPeriodEnd: boolean;
};

export type Payment = {
  id: string;
  provider: "paystack" | "manual_usd";
  reference: string;
  status: "pending" | "succeeded" | "failed" | "refunded";
  amountMinor: number;
  currency: string;
  fxRateToUsd: number | null;
  amountUsd: number;
  paidAt: string | null;
  createdAt: string;
};

export type ManualRequest = {
  id: string;
  planCode: PlanCode;
  interval: BillingInterval;
  claimedAmountUsd: number;
  claimedReference: string | null;
  note: string | null;
  status: "pending" | "approved" | "rejected";
  adminNote: string | null;
  approvedAmountUsd: number | null;
  grantedDays: number | null;
  reviewedAt: string | null;
  createdAt: string;
  /** Only populated on the admin queue. */
  userEmail?: string | null;
  userId?: string;
};

export async function getSubscription(): Promise<Subscription | null> {
  if (!isSupabaseConfigured) return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("subscriptions")
    .select("*")
    .maybeSingle();

  if (error) {
    console.error("[billing] getSubscription", error);
    return null;
  }
  if (!data) return null;

  return {
    id: data.id,
    planCode: data.plan_code,
    interval: data.interval,
    status: data.status,
    provider: data.provider,
    currentPeriodStart: data.current_period_start,
    currentPeriodEnd: data.current_period_end,
    amountPaidUsd: Number(data.amount_paid_usd),
    cancelAtPeriodEnd: data.cancel_at_period_end,
  };
}

export async function listPayments(limit = 20): Promise<Payment[]> {
  if (!isSupabaseConfigured) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("payments")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("[billing] listPayments", error);
    return [];
  }

  return (data ?? []).map((row) => ({
    id: row.id,
    provider: row.provider,
    reference: row.provider_reference,
    status: row.status,
    amountMinor: Number(row.amount_minor),
    currency: row.currency,
    fxRateToUsd: row.fx_rate_to_usd === null ? null : Number(row.fx_rate_to_usd),
    amountUsd: Number(row.amount_usd),
    paidAt: row.paid_at,
    createdAt: row.created_at,
  }));
}

export async function listMyManualRequests(): Promise<ManualRequest[]> {
  if (!isSupabaseConfigured) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("manual_payment_requests")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("[billing] listMyManualRequests", error);
    return [];
  }
  return (data ?? []).map(toManualRequest);
}

export function toManualRequest(row: Record<string, unknown>): ManualRequest {
  return {
    id: row.id as string,
    userId: row.user_id as string,
    planCode: row.plan_code as PlanCode,
    interval: row.interval as BillingInterval,
    claimedAmountUsd: Number(row.claimed_amount_usd),
    claimedReference: (row.claimed_reference as string) ?? null,
    note: (row.note as string) ?? null,
    status: row.status as ManualRequest["status"],
    adminNote: (row.admin_note as string) ?? null,
    approvedAmountUsd:
      row.approved_amount_usd === null
        ? null
        : Number(row.approved_amount_usd),
    grantedDays: (row.granted_days as number) ?? null,
    reviewedAt: (row.reviewed_at as string) ?? null,
    createdAt: row.created_at as string,
  };
}

/** True when the subscription entitles the user to paid features right now. */
export function isSubscriptionActive(sub: Subscription | null): boolean {
  if (!sub) return false;
  if (sub.status !== "active" && sub.status !== "trialing") return false;
  return new Date(sub.currentPeriodEnd).getTime() > Date.now();
}
