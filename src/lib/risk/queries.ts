import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  DEFAULT_RISK_SETTINGS,
  type RiskSettings,
} from "@/lib/risk/calculator";

/**
 * Risk settings read path.
 *
 * Returns defaults rather than null when the row is missing, so the dashboard
 * renders a working calculator on a brand-new account instead of an empty
 * state the user has to click through before seeing anything.
 */
export async function getRiskSettings(): Promise<RiskSettings> {
  if (!isSupabaseConfigured) {
    // A worked example, so the page demonstrates itself before any backend.
    return { ...DEFAULT_RISK_SETTINGS, accountBalance: 25_000 };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("risk_settings")
    .select("*")
    .maybeSingle();

  if (error) {
    console.error("[risk] getRiskSettings", error);
    return DEFAULT_RISK_SETTINGS;
  }
  if (!data) return DEFAULT_RISK_SETTINGS;

  // `numeric` arrives as a string over PostgREST — coerce every column.
  return {
    accountBalance: Number(data.account_balance),
    riskPerTradePercent: Number(data.risk_per_trade_percent),
    dailyLossLimitPercent: Number(data.daily_loss_limit_percent),
    maxOpenRiskPercent: Number(data.max_open_risk_percent),
    maxPositionPercent: Number(data.max_position_percent),
  };
}
