import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { AlertRule, AlertSeverity } from "@/lib/alerts/rules";
import type { Timeframe } from "@/lib/analysis/types";

/**
 * Read paths for alerts.
 *
 * These run as the signed-in user, so RLS does the authorization — there is no
 * `where user_id = ...` anywhere below, and there must not be: duplicating the
 * check in the query invites the two from drifting apart.
 */

export type AlertEvent = {
  id: string;
  ruleId: string | null;
  symbol: string;
  severity: AlertSeverity;
  title: string;
  detail: string;
  price: number | null;
  context: Record<string, unknown>;
  candleTime: string;
  deliveredTo: string[];
  read: boolean;
  createdAt: string;
};

/** Shape of a row as it comes back from PostgREST (snake_case). */
type RuleRow = {
  id: string;
  user_id: string;
  name: string;
  symbol: string;
  timeframe: string;
  kind: AlertRule["kind"];
  params: Record<string, unknown> | null;
  severity: AlertSeverity;
  notify_telegram: boolean;
  enabled: boolean;
  cooldown_minutes: number;
  last_triggered_at: string | null;
  created_at: string;
};

export function toRule(row: RuleRow): AlertRule {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    symbol: row.symbol,
    timeframe: row.timeframe as Timeframe,
    kind: row.kind,
    params: row.params ?? {},
    severity: row.severity,
    notifyTelegram: row.notify_telegram,
    enabled: row.enabled,
    cooldownMinutes: row.cooldown_minutes,
    lastTriggeredAt: row.last_triggered_at,
    createdAt: row.created_at,
  };
}

export async function listAlertRules(): Promise<AlertRule[]> {
  if (!isSupabaseConfigured) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("alert_rules")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("[alerts] listAlertRules", error);
    return [];
  }
  return (data as RuleRow[]).map(toRule);
}

export async function listAlertEvents(limit = 30): Promise<AlertEvent[]> {
  if (!isSupabaseConfigured) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("alert_events")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("[alerts] listAlertEvents", error);
    return [];
  }

  return (data ?? []).map((row) => ({
    id: row.id,
    ruleId: row.rule_id,
    symbol: row.symbol,
    severity: row.severity,
    title: row.title,
    detail: row.detail,
    price: row.price,
    context: row.context ?? {},
    candleTime: row.candle_time,
    deliveredTo: row.delivered_to ?? [],
    read: row.read,
    createdAt: row.created_at,
  }));
}

export async function countUnreadAlerts(): Promise<number> {
  if (!isSupabaseConfigured) return 0;

  const supabase = await createClient();
  const { count, error } = await supabase
    .from("alert_events")
    .select("id", { count: "exact", head: true })
    .eq("read", false);

  if (error) {
    console.error("[alerts] countUnreadAlerts", error);
    return 0;
  }
  return count ?? 0;
}
