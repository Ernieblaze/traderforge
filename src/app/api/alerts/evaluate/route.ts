import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchCandles } from "@/lib/market/candles";
import { evaluateRule } from "@/lib/alerts/engine";
import { isOffCooldown, type AlertRule } from "@/lib/alerts/rules";
import { toRule } from "@/lib/alerts/queries";
import { sendTelegramAlert, isTelegramConfigured } from "@/lib/notifications/telegram";
import type { Timeframe } from "@/lib/analysis/types";

/**
 * Alert evaluator — the scheduled half of the alert engine.
 *
 * Invoke from a cron (Vercel Cron, GitHub Actions, anything that can send an
 * HTTP request) as often as your shortest timeframe warrants:
 *
 *   POST /api/alerts/evaluate
 *   Authorization: Bearer $CRON_SECRET
 *
 * Runs on the service role because it must read every user's rules and write
 * events on their behalf — RLS is bypassed here and nowhere else.
 */

// Uses the service-role key and outbound fetch; never prerender it.
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured." },
      { status: 500 },
    );
  }

  // Without this the endpoint is an open trigger anyone can hammer, and each
  // call costs market-data requests and Telegram sends.
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const supabase = createAdminClient();

  const { data: ruleRows, error } = await supabase
    .from("alert_rules")
    .select("*")
    .eq("enabled", true);

  if (error) {
    console.error("[evaluate] load rules", error);
    return NextResponse.json({ error: "Could not load rules." }, { status: 500 });
  }

  const rules = (ruleRows ?? []).map(toRule);
  const now = new Date();
  const due = rules.filter((rule) => isOffCooldown(rule, now));

  // Many users watch the same symbols. Group first so each (symbol, timeframe)
  // series is fetched exactly once per pass instead of once per rule.
  const series = new Map<string, Awaited<ReturnType<typeof fetchCandles>>>();
  const keyOf = (r: AlertRule) => `${r.symbol}:${r.timeframe}`;

  await Promise.all(
    [...new Set(due.map(keyOf))].map(async (key) => {
      const [symbol, timeframe] = key.split(":");
      series.set(key, await fetchCandles(symbol, timeframe as Timeframe));
    }),
  );

  // Telegram chat ids, fetched once for the users who actually have a
  // Telegram-enabled rule firing.
  const chatIds = await loadChatIds(
    supabase,
    due.filter((r) => r.notifyTelegram).map((r) => r.userId),
  );

  let triggered = 0;
  let delivered = 0;

  for (const rule of due) {
    const candles = series.get(keyOf(rule));
    if (!candles?.length) continue;

    const hit = evaluateRule(rule, candles);
    if (!hit) continue;

    const deliveredTo: string[] = ["app"];
    const chatId = rule.notifyTelegram ? chatIds.get(rule.userId) : undefined;

    if (chatId && isTelegramConfigured) {
      const sent = await sendTelegramAlert(chatId, {
        severity: rule.severity,
        symbol: rule.symbol,
        title: hit.title,
        detail: hit.detail,
        price: hit.price,
        ruleName: rule.name,
        timeframe: rule.timeframe,
      });
      if (sent) {
        deliveredTo.push("telegram");
        delivered++;
      }
    }

    // `(rule_id, candle_time)` is unique, so a re-run over the same bar is a
    // no-op rather than a duplicate alert. `ignoreDuplicates` turns the
    // conflict into a silent skip instead of an error.
    const { error: insertError } = await supabase
      .from("alert_events")
      .upsert(
        {
          rule_id: rule.id,
          user_id: rule.userId,
          symbol: rule.symbol,
          severity: rule.severity,
          title: hit.title,
          detail: hit.detail,
          price: hit.price,
          context: hit.context,
          candle_time: new Date(hit.candleTime * 1000).toISOString(),
          delivered_to: deliveredTo,
        },
        { onConflict: "rule_id,candle_time", ignoreDuplicates: true },
      );

    if (insertError) {
      console.error("[evaluate] insert event", insertError);
      continue;
    }

    await supabase
      .from("alert_rules")
      .update({ last_triggered_at: now.toISOString() })
      .eq("id", rule.id);

    triggered++;
  }

  return NextResponse.json({
    scanned: rules.length,
    evaluated: due.length,
    triggered,
    delivered,
    at: now.toISOString(),
  });
}

async function loadChatIds(
  supabase: ReturnType<typeof createAdminClient>,
  userIds: string[],
) {
  const unique = [...new Set(userIds)];
  if (unique.length === 0) return new Map<string, string>();

  const { data, error } = await supabase
    .from("profiles")
    .select("id, telegram_chat_id")
    .in("id", unique)
    .not("telegram_chat_id", "is", null);

  if (error) {
    console.error("[evaluate] load chat ids", error);
    return new Map<string, string>();
  }

  return new Map(
    (data ?? []).map((row) => [row.id as string, row.telegram_chat_id as string]),
  );
}
