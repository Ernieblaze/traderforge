import "server-only";

import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { toManualRequest, type ManualRequest } from "@/lib/billing/queries";
import type { BillingInterval, PlanCode } from "@/lib/billing/plans";

/**
 * Admin read paths.
 *
 * These run as the *signed-in admin*, not the service role — the `is_admin()`
 * RLS policies are what grant the wider visibility. That means a bug in the
 * guard can't turn into a data leak: a non-admin session reaching this code
 * still sees only its own rows.
 */

export type AdminUserRow = {
  id: string;
  email: string | null;
  fullName: string | null;
  avatarUrl: string | null;
  createdAt: string;
  planCode: PlanCode | null;
  interval: BillingInterval | null;
  subscriptionStatus: string | null;
  currentPeriodEnd: string | null;
  amountPaidUsd: number | null;
  provider: string | null;
  tradeCount: number;
  ruleCount: number;
  /**
   * Resolved here rather than in the component. Reading the clock during
   * render is impure — it makes the same props produce different output on a
   * re-render — so the comparison happens once, at query time.
   */
  isExpired: boolean;
};

export async function listUsers(limit = 100): Promise<AdminUserRow[]> {
  // No demo fallback here, unlike the trader-facing pages. Reaching this code
  // requires an admin session, which requires Supabase — so a fixture branch
  // would be unreachable by construction.
  if (!isSupabaseConfigured) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("admin_user_overview")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("[admin] listUsers", error);
    return [];
  }

  const now = Date.now();
  return (data ?? []).map((row) => ({
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    avatarUrl: row.avatar_url,
    createdAt: row.created_at,
    planCode: row.plan_code,
    interval: row.interval,
    subscriptionStatus: row.subscription_status,
    currentPeriodEnd: row.current_period_end,
    amountPaidUsd:
      row.amount_paid_usd === null ? null : Number(row.amount_paid_usd),
    provider: row.provider,
    tradeCount: Number(row.trade_count ?? 0),
    ruleCount: Number(row.rule_count ?? 0),
    isExpired:
      row.current_period_end !== null &&
      new Date(row.current_period_end).getTime() < now,
  }));
}

export async function listPendingManualRequests(): Promise<ManualRequest[]> {
  if (!isSupabaseConfigured) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("manual_payment_requests")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    console.error("[admin] listPendingManualRequests", error);
    return [];
  }
  return (data ?? []).map(toManualRequest);
}

export type AdminAnalytics = {
  totalUsers: number;
  activeSubscriptions: number;
  paidUsers: number;
  /** Monthly recurring revenue, normalized from every billing interval. */
  mrrUsd: number;
  lifetimeRevenueUsd: number;
  pendingRequests: number;
  conversionPercent: number;
  manualShareOfPaid: number;
};

const INTERVAL_MONTHS: Record<string, number> = {
  monthly: 1,
  biannual: 6,
  annual: 12,
};

export function computeAnalytics(
  users: AdminUserRow[],
  requests: ManualRequest[],
): AdminAnalytics {
  const active = users.filter(
    (u) =>
      u.subscriptionStatus === "active" &&
      u.currentPeriodEnd !== null &&
      new Date(u.currentPeriodEnd).getTime() > Date.now(),
  );

  // Normalize every interval to a monthly figure, otherwise an annual plan
  // looks like twelve months of revenue in the month it was sold.
  const mrrUsd = active.reduce((sum, u) => {
    const months = INTERVAL_MONTHS[u.interval ?? "monthly"] ?? 1;
    return sum + (u.amountPaidUsd ?? 0) / months;
  }, 0);

  const lifetimeRevenueUsd = users.reduce(
    (sum, u) => sum + (u.amountPaidUsd ?? 0),
    0,
  );

  const manualPaid = active.filter((u) => u.provider === "manual_usd").length;

  return {
    totalUsers: users.length,
    activeSubscriptions: active.length,
    paidUsers: active.filter((u) => u.planCode !== "starter").length,
    mrrUsd,
    lifetimeRevenueUsd,
    pendingRequests: requests.filter((r) => r.status === "pending").length,
    conversionPercent: users.length
      ? (active.length / users.length) * 100
      : 0,
    manualShareOfPaid: active.length ? (manualPaid / active.length) * 100 : 0,
  };
}
