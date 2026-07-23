import type { JournalTrade } from "@/lib/journal/types";

/**
 * A demo trade log used only when Supabase isn't configured.
 *
 * Shaped so the insight engine has something to actually find: the "revenge"
 * trades lose, the "fvg-retest" setup is the profitable one, and a couple of
 * trades exceed their stop — those are the three findings the analyzer should
 * surface, which makes this doubles as a fixture for eyeballing it.
 *
 * All dates are literals — a clock-derived log would differ between the server
 * render and client hydration. Delete this file once the table has real rows.
 */

let seq = 0;
function trade(t: Partial<JournalTrade> & Pick<JournalTrade, "symbol" | "side" | "quantity" | "entryPrice" | "entryAt">): JournalTrade {
  seq += 1;
  return {
    id: `demo-${seq}`,
    exitPrice: null,
    stopLoss: null,
    takeProfit: null,
    fees: 2,
    exitAt: null,
    setup: null,
    emotion: null,
    notes: null,
    tags: [],
    createdAt: t.entryAt,
    ...t,
  };
}

export const DEMO_TRADES: JournalTrade[] = [
  trade({ symbol: "NVDA", side: "long", quantity: 100, entryPrice: 118.4, exitPrice: 126.1, stopLoss: 115.2, entryAt: "2026-06-02T13:35:00Z", exitAt: "2026-06-02T18:10:00Z", setup: "fvg-retest", emotion: "calm", notes: "Waited for the 15m gap to fill before entering." }),
  trade({ symbol: "NVDA", side: "long", quantity: 100, entryPrice: 121.0, exitPrice: 119.4, stopLoss: 118.8, entryAt: "2026-06-04T14:05:00Z", exitAt: "2026-06-04T15:40:00Z", setup: "fvg-retest", emotion: "calm" }),
  trade({ symbol: "BTC", side: "long", quantity: 0.4, entryPrice: 61240, exitPrice: 64100, stopLoss: 60100, entryAt: "2026-06-05T09:00:00Z", exitAt: "2026-06-07T11:20:00Z", setup: "fvg-retest", emotion: "confident" }),
  trade({ symbol: "TSLA", side: "short", quantity: 50, entryPrice: 262.5, exitPrice: 271.9, stopLoss: 266.0, entryAt: "2026-06-08T15:00:00Z", exitAt: "2026-06-08T19:55:00Z", setup: "breakout", emotion: "revenge", notes: "Chased after the NVDA stop-out. Moved the stop." }),
  trade({ symbol: "TSLA", side: "short", quantity: 60, entryPrice: 268.0, exitPrice: 276.4, stopLoss: 271.0, entryAt: "2026-06-09T14:20:00Z", exitAt: "2026-06-09T17:05:00Z", setup: "breakout", emotion: "revenge", notes: "Same mistake, larger size." }),
  trade({ symbol: "AAPL", side: "long", quantity: 150, entryPrice: 227.1, exitPrice: 231.8, stopLoss: 224.9, entryAt: "2026-06-11T13:40:00Z", exitAt: "2026-06-11T19:30:00Z", setup: "fvg-retest", emotion: "calm" }),
  trade({ symbol: "AAPL", side: "long", quantity: 150, entryPrice: 232.4, exitPrice: 230.1, stopLoss: 229.9, entryAt: "2026-06-12T14:00:00Z", exitAt: "2026-06-12T16:15:00Z", setup: "order-block", emotion: "hesitant" }),
  trade({ symbol: "ETH", side: "long", quantity: 5, entryPrice: 3180, exitPrice: 3402, stopLoss: 3090, entryAt: "2026-06-15T08:10:00Z", exitAt: "2026-06-17T12:00:00Z", setup: "fvg-retest", emotion: "confident" }),
  trade({ symbol: "ETH", side: "short", quantity: 4, entryPrice: 3450, exitPrice: 3512, stopLoss: 3495, entryAt: "2026-06-18T10:30:00Z", exitAt: "2026-06-18T16:45:00Z", setup: "breakout", emotion: "fomo" }),
  trade({ symbol: "MSFT", side: "long", quantity: 80, entryPrice: 412.0, exitPrice: 419.6, stopLoss: 407.5, entryAt: "2026-06-19T13:45:00Z", exitAt: "2026-06-20T14:10:00Z", setup: "order-block", emotion: "calm" }),
  trade({ symbol: "MSFT", side: "long", quantity: 80, entryPrice: 421.3, exitPrice: 416.7, stopLoss: 417.0, entryAt: "2026-06-23T14:00:00Z", exitAt: "2026-06-23T18:20:00Z", setup: "order-block", emotion: "bored" }),
  trade({ symbol: "SPY", side: "long", quantity: 120, entryPrice: 596.2, exitPrice: 604.1, stopLoss: 592.8, entryAt: "2026-06-25T13:35:00Z", exitAt: "2026-06-26T19:50:00Z", setup: "fvg-retest", emotion: "calm" }),
  trade({ symbol: "AMD", side: "short", quantity: 90, entryPrice: 172.4, exitPrice: 181.0, stopLoss: 175.5, entryAt: "2026-06-29T15:10:00Z", exitAt: "2026-06-29T20:00:00Z", setup: "breakout", emotion: "revenge", notes: "Third revenge trade this month." }),
  trade({ symbol: "AMD", side: "long", quantity: 90, entryPrice: 165.0, exitPrice: 170.2, stopLoss: 162.4, entryAt: "2026-07-02T13:50:00Z", exitAt: "2026-07-03T15:30:00Z", setup: "fvg-retest", emotion: "confident" }),
  trade({ symbol: "BTC", side: "long", quantity: 0.5, entryPrice: 65800, exitPrice: 68910, stopLoss: 64200, entryAt: "2026-07-06T07:20:00Z", exitAt: "2026-07-09T10:40:00Z", setup: "fvg-retest", emotion: "calm" }),
  trade({ symbol: "META", side: "short", quantity: 40, entryPrice: 602.0, exitPrice: 596.3, stopLoss: 608.5, entryAt: "2026-07-10T14:15:00Z", exitAt: "2026-07-10T19:05:00Z", setup: "order-block", emotion: "confident" }),
  trade({ symbol: "GOLD", side: "long", quantity: 30, entryPrice: 2650.0, exitPrice: 2688.4, stopLoss: 2634.0, entryAt: "2026-07-14T09:00:00Z", exitAt: "2026-07-16T13:20:00Z", setup: "fvg-retest", emotion: "calm" }),
  trade({ symbol: "NVDA", side: "long", quantity: 120, entryPrice: 129.8, exitPrice: 134.6, stopLoss: 127.1, entryAt: "2026-07-17T13:40:00Z", exitAt: "2026-07-20T18:00:00Z", setup: "fvg-retest", emotion: "confident" }),
  // Two more revenge/breakout losers. Not padding: MIN_SAMPLE in the insight
  // engine is 5, so without these the emotion and worst-setup findings are
  // (correctly) suppressed and the demo never shows off its best output.
  trade({ symbol: "TSLA", side: "short", quantity: 70, entryPrice: 271.0, exitPrice: 279.2, stopLoss: 274.5, entryAt: "2026-07-07T14:40:00Z", exitAt: "2026-07-07T18:30:00Z", setup: "breakout", emotion: "revenge", notes: "Averaged down. Should have walked away." }),
  trade({ symbol: "AMD", side: "short", quantity: 80, entryPrice: 169.8, exitPrice: 174.3, stopLoss: 172.0, entryAt: "2026-07-13T15:05:00Z", exitAt: "2026-07-13T19:40:00Z", setup: "breakout", emotion: "revenge" }),

  // Two still-open positions, so the open/closed split is exercised too.
  trade({ symbol: "SPY", side: "long", quantity: 100, entryPrice: 601.4, stopLoss: 596.0, entryAt: "2026-07-22T13:35:00Z", setup: "order-block", emotion: "calm" }),
  trade({ symbol: "ETH", side: "long", quantity: 3, entryPrice: 3380, stopLoss: 3280, entryAt: "2026-07-22T09:15:00Z", setup: "fvg-retest", emotion: "calm" }),
];
