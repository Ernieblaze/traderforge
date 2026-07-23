"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient, getCurrentUser } from "@/lib/supabase/server";

/**
 * Write paths for the trade journal.
 *
 * Numeric fields arrive as strings from the form; `optionalNumber` returns
 * `null` for a blank input rather than `0`, because "no stop recorded" and "a
 * stop at zero" are very different facts and the insight engine treats them
 * differently.
 */

export type TradeFormState = { error: string | null };

export async function createTrade(
  _prev: TradeFormState,
  formData: FormData,
): Promise<TradeFormState> {
  const user = await getCurrentUser();
  if (!user) return { error: "You must be signed in to log a trade." };

  const symbol = str(formData.get("symbol")).toUpperCase().trim();
  const quantity = optionalNumber(formData.get("quantity"));
  const entryPrice = optionalNumber(formData.get("entryPrice"));
  const entryAt = str(formData.get("entryAt"));

  if (!symbol) return { error: "Symbol is required." };
  if (!quantity || quantity <= 0) return { error: "Quantity must be above 0." };
  if (!entryPrice || entryPrice <= 0) {
    return { error: "Entry price must be above 0." };
  }
  if (!entryAt) return { error: "Entry time is required." };

  const exitPrice = optionalNumber(formData.get("exitPrice"));
  const exitAt = str(formData.get("exitAt"));

  // The database enforces this too (`exit_fields_together`), but catching it
  // here produces a useful message instead of a constraint-violation string.
  if ((exitPrice === null) !== (exitAt === "")) {
    return { error: "Exit price and exit time must be filled in together." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("journal_trades").insert({
    user_id: user.id,
    symbol,
    side: str(formData.get("side")) === "short" ? "short" : "long",
    quantity,
    entry_price: entryPrice,
    exit_price: exitPrice,
    stop_loss: optionalNumber(formData.get("stopLoss")),
    take_profit: optionalNumber(formData.get("takeProfit")),
    fees: optionalNumber(formData.get("fees")) ?? 0,
    entry_at: new Date(entryAt).toISOString(),
    exit_at: exitAt ? new Date(exitAt).toISOString() : null,
    setup: str(formData.get("setup")).trim() || null,
    emotion: str(formData.get("emotion")).trim() || null,
    notes: str(formData.get("notes")).trim() || null,
  });

  if (error) {
    console.error("[journal] createTrade", error);
    return { error: "Could not save the trade." };
  }

  revalidatePath("/journal");
  redirect("/journal");
}

export async function deleteTrade(formData: FormData) {
  const id = str(formData.get("id"));

  const supabase = await createClient();
  // RLS scopes the delete to the owner; no user_id filter needed.
  const { error } = await supabase.from("journal_trades").delete().eq("id", id);

  if (error) console.error("[journal] deleteTrade", error);
  revalidatePath("/journal");
}

function str(value: FormDataEntryValue | null) {
  return typeof value === "string" ? value : "";
}

/** `null` for blank/invalid — never silently 0. */
function optionalNumber(value: FormDataEntryValue | null): number | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}
