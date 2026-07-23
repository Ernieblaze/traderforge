"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/server";
import { parseParams, type AlertKind, type AlertSeverity } from "@/lib/alerts/rules";
import { TIMEFRAMES, type Timeframe } from "@/lib/analysis/types";

/**
 * Write paths for alert rules.
 *
 * All input arrives as `FormData` from a progressively-enhanced form, so every
 * field is a string until proven otherwise — `parseParams` is what turns the
 * kind-specific fields into a validated object.
 */

export type ActionResult = { ok: true } | { ok: false; error: string };

export async function createAlertRule(
  formData: FormData,
): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "You must be signed in." };

  const kind = str(formData.get("kind")) as AlertKind;
  const symbol = str(formData.get("symbol")).toUpperCase().trim();
  const timeframe = str(formData.get("timeframe")) as Timeframe;

  if (!symbol) return { ok: false, error: "Symbol is required." };
  if (!TIMEFRAMES.includes(timeframe)) {
    return { ok: false, error: "Unknown timeframe." };
  }

  // Kind-specific inputs are namespaced in the form as `param.<name>`, so one
  // form can carry every rule kind's fields without them colliding.
  const rawParams: Record<string, unknown> = {};
  for (const [key, value] of formData.entries()) {
    if (key.startsWith("param.")) rawParams[key.slice(6)] = value;
  }

  const supabase = await createClient();
  const { error } = await supabase.from("alert_rules").insert({
    user_id: user.id,
    name: str(formData.get("name")) || `${symbol} ${kind}`,
    symbol,
    timeframe,
    kind,
    params: parseParams(kind, rawParams),
    severity: (str(formData.get("severity")) || "info") as AlertSeverity,
    notify_telegram: formData.get("notifyTelegram") === "on",
    cooldown_minutes: Number(formData.get("cooldownMinutes") ?? 60) || 60,
  });

  if (error) {
    console.error("[alerts] createAlertRule", error);
    return { ok: false, error: "Could not save the rule." };
  }

  revalidatePath("/alerts");
  return { ok: true };
}

export async function toggleAlertRule(formData: FormData) {
  const id = str(formData.get("id"));
  // The checkbox posts the state we want *after* the toggle.
  const enabled = formData.get("enabled") === "true";

  const supabase = await createClient();
  // No `.eq("user_id", ...)` — RLS already scopes the update to this user.
  const { error } = await supabase
    .from("alert_rules")
    .update({ enabled })
    .eq("id", id);

  if (error) console.error("[alerts] toggleAlertRule", error);
  revalidatePath("/alerts");
}

export async function deleteAlertRule(formData: FormData) {
  const id = str(formData.get("id"));

  const supabase = await createClient();
  const { error } = await supabase.from("alert_rules").delete().eq("id", id);

  if (error) console.error("[alerts] deleteAlertRule", error);
  revalidatePath("/alerts");
}

export async function markAlertsRead() {
  const supabase = await createClient();
  const { error } = await supabase
    .from("alert_events")
    .update({ read: true })
    .eq("read", false);

  if (error) console.error("[alerts] markAlertsRead", error);
  revalidatePath("/alerts");
  revalidatePath("/dashboard");
}

function str(value: FormDataEntryValue | null) {
  return typeof value === "string" ? value : "";
}
