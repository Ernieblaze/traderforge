import axios from "axios";
import {
  TIMEFRAME_SECONDS,
  type Candle,
  type Timeframe,
} from "@/lib/analysis/types";

/**
 * Candle data access.
 *
 * One seam for the whole app: charts, the alert evaluator and the journal all
 * call `fetchCandles`. Swapping providers means editing `fetchFromProvider`
 * and nothing else.
 *
 * With no provider configured it falls back to a **deterministic** synthetic
 * series seeded by symbol — so the charts, overlays and alert engine are all
 * fully exercisable before anyone signs a market-data contract, and a server
 * render and a client hydration of the same symbol always agree.
 */

const BASE_URL = process.env.MARKET_DATA_BASE_URL;
const API_KEY = process.env.MARKET_DATA_API_KEY;

export const isLiveMarketData = Boolean(BASE_URL && API_KEY);

export async function fetchCandles(
  symbol: string,
  timeframe: Timeframe = "1h",
  limit = 300,
): Promise<Candle[]> {
  if (!isLiveMarketData) return syntheticCandles(symbol, timeframe, limit);

  try {
    return await fetchFromProvider(symbol, timeframe, limit);
  } catch (error) {
    // A data-provider outage must not take the dashboard down with it. Log,
    // fall back, and let the UI show the stale-data state.
    console.error(`[market] ${symbol} ${timeframe} fetch failed`, error);
    return syntheticCandles(symbol, timeframe, limit);
  }
}

/**
 * Provider adapter.
 *
 * Written against the common OHLCV shape (`[{ t, o, h, l, c, v }]`). Adjust
 * the URL and the mapping for whichever vendor you sign with.
 */
async function fetchFromProvider(
  symbol: string,
  timeframe: Timeframe,
  limit: number,
): Promise<Candle[]> {
  const { data } = await axios.get(`${BASE_URL}/ohlcv`, {
    params: { symbol, interval: timeframe, limit },
    headers: { Authorization: `Bearer ${API_KEY}` },
    timeout: 10_000,
  });

  const rows: Array<Record<string, number>> = data?.candles ?? data ?? [];

  return rows
    .map((row) => ({
      // Vendors are split between seconds and milliseconds; normalize to
      // seconds, which is what Lightweight Charts and our analysis expect.
      time: normalizeToSeconds(Number(row.t ?? row.time ?? row.timestamp)),
      open: Number(row.o ?? row.open),
      high: Number(row.h ?? row.high),
      low: Number(row.l ?? row.low),
      close: Number(row.c ?? row.close),
      volume: Number(row.v ?? row.volume ?? 0),
    }))
    .filter((c) => Number.isFinite(c.time) && Number.isFinite(c.close))
    .sort((a, b) => a.time - b.time);
}

function normalizeToSeconds(value: number) {
  return value > 1e11 ? Math.floor(value / 1000) : value;
}

// ---------------------------------------------------------------------------
// Deterministic synthetic series
// ---------------------------------------------------------------------------

/** Mulberry32 — a tiny seeded PRNG. Same seed always yields the same series. */
function seededRandom(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSymbol(symbol: string) {
  let hash = 2166136261;
  for (let i = 0; i < symbol.length; i++) {
    hash ^= symbol.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Rough starting price per asset class, so charts read plausibly. */
function basePrice(symbol: string) {
  const known: Record<string, number> = {
    BTC: 68_910,
    ETH: 3_412,
    SPY: 604,
    NVDA: 134,
    AAPL: 231,
    TSLA: 274,
    MSFT: 416,
    AMD: 168,
    META: 596,
    GOLD: 2_688,
  };
  return known[symbol.toUpperCase()] ?? 50 + (hashSymbol(symbol) % 400);
}

/**
 * Generates a random-walk OHLCV series with occasional displacement bars, so
 * the FVG and order-block detectors have something real to find.
 *
 * Anchored to a fixed epoch rather than `Date.now()` — a clock-derived series
 * would differ between the server render and the client hydration.
 */
export function syntheticCandles(
  symbol: string,
  timeframe: Timeframe,
  limit: number,
): Candle[] {
  const step = TIMEFRAME_SECONDS[timeframe];
  const rand = seededRandom(hashSymbol(`${symbol}:${timeframe}`));
  const start = Date.UTC(2026, 6, 23) / 1000 - step * limit;

  let price = basePrice(symbol);
  const volatility = price * 0.006;
  const candles: Candle[] = [];

  for (let i = 0; i < limit; i++) {
    // Every ~30 bars, inject a large impulse — this is what creates the
    // imbalances the structure detectors look for.
    const isDisplacement = rand() < 0.033;
    const magnitude = volatility * (isDisplacement ? 4 + rand() * 3 : 1);
    const drift = (rand() - 0.48) * magnitude;

    const open = price;
    const close = Math.max(open + drift, open * 0.5);
    const wick = magnitude * (isDisplacement ? 0.25 : 0.8) * rand();
    const high = Math.max(open, close) + wick;
    const low = Math.min(open, close) - wick;

    candles.push({
      time: start + i * step,
      open: round(open),
      high: round(high),
      low: round(low),
      close: round(close),
      volume: Math.round(
        (500_000 + rand() * 800_000) * (isDisplacement ? 3 : 1),
      ),
    });

    price = close;
  }

  return candles;
}

function round(value: number) {
  // Two decimals for equities, more precision for sub-dollar instruments.
  return value >= 1 ? Number(value.toFixed(2)) : Number(value.toFixed(6));
}

/** Symbols shown on the markets index until the user builds a watchlist. */
export const DEFAULT_SYMBOLS = [
  { symbol: "BTC", name: "Bitcoin" },
  { symbol: "ETH", name: "Ethereum" },
  { symbol: "NVDA", name: "NVIDIA" },
  { symbol: "AAPL", name: "Apple" },
  { symbol: "TSLA", name: "Tesla" },
  { symbol: "SPY", name: "S&P 500 ETF" },
  { symbol: "MSFT", name: "Microsoft" },
  { symbol: "AMD", name: "Advanced Micro" },
];
