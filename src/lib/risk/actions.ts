"use server";

import { revalidatePath } from "next/cache";
import { createClient, getCurrentUser } from "@/lib/supabase/server";

export type RiskFormState = { error: string | null; saved: boolean };

/**
 * Saves the risk profile.
 *
 * Uses `upsert` because the row may not exist yet — the first save on a new
 * account is an insert, every subsequent one an update, and branching on that
 * in application code is a race waiting to happen.
 */
export async function saveRiskSettings(
  _prev: RiskFormState,
  formData: FormData,
): Promise<RiskFormState> {
  const user = await getCurrentUser();
  if (!user) return { error: "You must be signed in.", saved: false };

  const balance = number(formData.get("accountBalance"));
  const riskPerTrade = number(formData.get("riskPerTradePercent"));
  const dailyLoss = number(formData.get("dailyLossLimitPercent"));
  const maxOpenRisk = number(formData.get("maxOpenRiskPercent"));
  const maxPosition = number(formData.get("maxPositionPercent"));

  if (balance === null || balance < 0) {
    return { error: "Account balance must be zero or more.", saved: false };
  }
  for (const [label, value] of [
    ["Risk per trade", riskPerTrade],
    ["Daily loss limit", dailyLoss],
    ["Max open risk", maxOpenRisk],
    ["Max position size", maxPosition],
  ] as const) {
    if (value === null || value <= 0 || value > 100) {
      return { error: `${label} must be between 0 and 100%.`, saved: false };
    }
  }

  const supabase = await createClient();
  const { error } = await supabase.from("risk_settings").upsert(
    {
      user_id: user.id,
      account_balance: balance,
      risk_per_trade_percent: riskPerTrade,
      daily_loss_limit_percent: dailyLoss,
      max_open_risk_percent: maxOpenRisk,
      max_position_percent: maxPosition,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );

  if (error) {
    console.error("[risk] saveRiskSettings", error);
    return { error: "Could not save your risk profile.", saved: false };
  }

  revalidatePath("/risk");
  revalidatePath("/dashboard");
  return { error: null, saved: true };
}

function number(value: FormDataEntryValue | null): number | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}
