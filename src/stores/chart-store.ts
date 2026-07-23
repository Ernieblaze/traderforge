"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Timeframe } from "@/lib/analysis/types";

/**
 * Chart UI state.
 *
 * This is the one category of state that genuinely belongs in a client store:
 * it is cross-component (toolbar toggles it, canvas reads it), survives
 * navigation, and never touches the server. Everything with a database behind
 * it — rules, trades, events — stays in Server Components + Server Actions
 * rather than being mirrored here.
 *
 * Persisted so a trader's overlay preferences survive a reload.
 */

export type Overlay = "ema" | "fvg" | "orderBlocks" | "volume" | "rsi";

type ChartState = {
  timeframe: Timeframe;
  overlays: Record<Overlay, boolean>;
  emaFast: number;
  emaSlow: number;
  setTimeframe: (timeframe: Timeframe) => void;
  toggleOverlay: (overlay: Overlay) => void;
  setEmaPeriods: (fast: number, slow: number) => void;
};

export const useChartStore = create<ChartState>()(
  persist(
    (set) => ({
      timeframe: "1h",
      overlays: {
        ema: true,
        fvg: true,
        orderBlocks: true,
        volume: true,
        rsi: false,
      },
      emaFast: 21,
      emaSlow: 50,

      setTimeframe: (timeframe) => set({ timeframe }),

      toggleOverlay: (overlay) =>
        set((state) => ({
          overlays: { ...state.overlays, [overlay]: !state.overlays[overlay] },
        })),

      setEmaPeriods: (emaFast, emaSlow) => set({ emaFast, emaSlow }),
    }),
    {
      name: "traderforge.chart",
      // Only persist preferences. Anything derived stays out of localStorage so
      // a schema change can't resurrect stale shapes on next load.
      partialize: (state) => ({
        timeframe: state.timeframe,
        overlays: state.overlays,
        emaFast: state.emaFast,
        emaSlow: state.emaSlow,
      }),
    },
  ),
);
