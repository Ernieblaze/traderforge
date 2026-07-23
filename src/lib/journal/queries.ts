import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { JournalTrade } from "@/lib/journal/types";
import { DEMO_TRADES } from "@/lib/journal/demo-data";

/** Reads for the trade journal. RLS scopes every row to the signed-in user. */

type TradeRow = {
  id: string;
  symbol: string;
  side: "long" | "short";
  quantity: string | number;
  entry_price: string | number;
  exit_price: string | number | null;
  stop_loss: string | number | null;
  take_profit: string | number | null;
  fees: string | number;
  entry_at: string;
  exit_at: string | null;
  setup: string | null;
  emotion: string | null;
  notes: string | null;
  tags: string[] | null;
  created_at: string;
};

/**
 * Postgres `numeric` arrives over PostgREST as a **string** so that arbitrary
 * precision survives the wire. Every numeric column has to be coerced here, or
 * `entryPrice - exitPrice` silently becomes string concatenation.
 */
function toTrade(row: TradeRow): JournalTrade {
  return {
    id: row.id,
    symbol: row.symbol,
    side: row.side,
    quantity: Number(row.quantity),
    entryPrice: Number(row.entry_price),
    exitPrice: row.exit_price === null ? null : Number(row.exit_price),
    stopLoss: row.stop_loss === null ? null : Number(row.stop_loss),
    takeProfit: row.take_profit === null ? null : Number(row.take_profit),
    fees: Number(row.fees),
    entryAt: row.entry_at,
    exitAt: row.exit_at,
    setup: row.setup,
    emotion: row.emotion,
    notes: row.notes,
    tags: row.tags ?? [],
    createdAt: row.created_at,
  };
}

export async function listTrades(limit = 200): Promise<JournalTrade[]> {
  // Before Supabase is wired up, hand back a demo log so the stats, insight
  // engine and charts are all visibly working rather than showing empty states.
  if (!isSupabaseConfigured) return DEMO_TRADES;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("journal_trades")
    .select("*")
    .order("entry_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("[journal] listTrades", error);
    return [];
  }
  return (data as TradeRow[]).map(toTrade);
}
