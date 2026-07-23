"use client";

import { useEffect, useRef } from "react";
import {
  CandlestickSeries,
  HistogramSeries,
  LineSeries,
  createChart,
  createSeriesMarkers,
  type IChartApi,
  type ISeriesApi,
  type ISeriesMarkersPluginApi,
  type SeriesMarker,
  type Time,
} from "lightweight-charts";
import { closes, ema } from "@/lib/analysis/indicators";
import {
  detectFairValueGaps,
  detectOrderBlocks,
} from "@/lib/analysis/structures";
import type { Candle } from "@/lib/analysis/types";
import { useChartStore } from "@/stores/chart-store";
import { ZonePrimitive, type Zone } from "@/components/chart/zone-primitive";

/**
 * Candlestick chart with structure overlays.
 *
 * Lightweight Charts owns a canvas imperatively, so the whole thing lives in
 * refs rather than React state — React renders the container div exactly once
 * and never re-renders it. Two effects with different dependencies:
 *
 *  1. Create the chart (runs once). Tearing the chart down on every overlay
 *     toggle would reset the user's pan and zoom.
 *  2. Push data and overlays (runs whenever candles or overlay prefs change).
 */
export function TradingChart({
  candles,
  height = 460,
}: {
  candles: Candle[];
  height?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<"Histogram"> | null>(null);
  const fastEmaRef = useRef<ISeriesApi<"Line"> | null>(null);
  const slowEmaRef = useRef<ISeriesApi<"Line"> | null>(null);
  const zonesRef = useRef<ZonePrimitive | null>(null);
  // Explicit `<Time>`: `createSeriesMarkers`' type parameter defaults to
  // `unknown`, so inferring from the return type would not accept Time markers.
  const markersRef = useRef<ISeriesMarkersPluginApi<Time> | null>(null);

  const overlays = useChartStore((s) => s.overlays);
  const emaFast = useChartStore((s) => s.emaFast);
  const emaSlow = useChartStore((s) => s.emaSlow);

  // ---- 1. Create the chart once -----------------------------------------
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const chart = createChart(container, {
      autoSize: true,
      layout: {
        background: { color: "transparent" },
        textColor: "#8b9bb4",
        fontFamily: "var(--font-inter), system-ui, sans-serif",
        attributionLogo: false,
      },
      grid: {
        vertLines: { color: "rgba(26, 36, 52, 0.6)" },
        horzLines: { color: "rgba(26, 36, 52, 0.6)" },
      },
      rightPriceScale: { borderColor: "#1a2434" },
      timeScale: { borderColor: "#1a2434", timeVisible: true },
      crosshair: {
        vertLine: { color: "#26344a", labelBackgroundColor: "#111926" },
        horzLine: { color: "#26344a", labelBackgroundColor: "#111926" },
      },
    });

    // v5 API: series are created by passing a series *definition*, not by
    // calling a per-type method (`addCandlestickSeries` was removed).
    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: "#10b981",
      downColor: "#f43f5e",
      borderUpColor: "#10b981",
      borderDownColor: "#f43f5e",
      wickUpColor: "#10b981",
      wickDownColor: "#f43f5e",
    });

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: "volume" },
      // Empty priceScaleId puts volume on its own invisible scale, so it can
      // share the pane with price without distorting the candle axis.
      priceScaleId: "",
    });
    volumeSeries.priceScale().applyOptions({
      scaleMargins: { top: 0.82, bottom: 0 },
    });

    const fast = chart.addSeries(LineSeries, {
      color: "#e3b341",
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
    });
    const slow = chart.addSeries(LineSeries, {
      color: "#3b82f6",
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
    });

    const zones = new ZonePrimitive();
    candleSeries.attachPrimitive(zones);

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;
    volumeSeriesRef.current = volumeSeries;
    fastEmaRef.current = fast;
    slowEmaRef.current = slow;
    zonesRef.current = zones;
    markersRef.current = createSeriesMarkers(candleSeries, []);

    return () => {
      chart.remove();
      chartRef.current = null;
      candleSeriesRef.current = null;
      volumeSeriesRef.current = null;
      fastEmaRef.current = null;
      slowEmaRef.current = null;
      zonesRef.current = null;
      markersRef.current = null;
    };
  }, []);

  // ---- 2. Push data and overlays ----------------------------------------
  useEffect(() => {
    const candleSeries = candleSeriesRef.current;
    const volumeSeries = volumeSeriesRef.current;
    const fast = fastEmaRef.current;
    const slow = slowEmaRef.current;
    const zones = zonesRef.current;
    const markers = markersRef.current;
    if (!candleSeries || !volumeSeries || !fast || !slow || !zones || !markers) {
      return;
    }
    if (candles.length === 0) return;

    candleSeries.setData(
      candles.map((c) => ({
        time: c.time as Time,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      })),
    );

    volumeSeries.setData(
      overlays.volume
        ? candles.map((c) => ({
            time: c.time as Time,
            value: c.volume,
            color:
              c.close >= c.open
                ? "rgba(16, 185, 129, 0.28)"
                : "rgba(244, 63, 94, 0.28)",
          }))
        : [],
    );

    const values = closes(candles);
    fast.setData(toLineData(candles, overlays.ema ? ema(values, emaFast) : []));
    slow.setData(toLineData(candles, overlays.ema ? ema(values, emaSlow) : []));

    // ---- Structure zones -------------------------------------------------
    const drawn: Zone[] = [];

    if (overlays.fvg) {
      // Unfilled gaps only: a filled gap is history, and drawing every one
      // turns the chart into confetti.
      for (const gap of detectFairValueGaps(candles, { minSizePercent: 0.15 })) {
        if (gap.filled) continue;
        const bullish = gap.direction === "bullish";
        drawn.push({
          from: gap.time,
          to: null,
          top: gap.top,
          bottom: gap.bottom,
          fill: bullish
            ? "rgba(16, 185, 129, 0.10)"
            : "rgba(244, 63, 94, 0.10)",
          stroke: bullish
            ? "rgba(16, 185, 129, 0.45)"
            : "rgba(244, 63, 94, 0.45)",
          label: "FVG",
        });
      }
    }

    if (overlays.orderBlocks) {
      for (const block of detectOrderBlocks(candles)) {
        if (block.mitigated) continue;
        const bullish = block.direction === "bullish";
        drawn.push({
          from: block.time,
          to: null,
          top: block.top,
          bottom: block.bottom,
          fill: bullish
            ? "rgba(227, 179, 65, 0.10)"
            : "rgba(59, 130, 246, 0.10)",
          stroke: bullish
            ? "rgba(227, 179, 65, 0.5)"
            : "rgba(59, 130, 246, 0.5)",
          label: "OB",
        });
      }
    }

    zones.setZones(drawn);

    // ---- Displacement markers -------------------------------------------
    // Mark the candle that *created* each unfilled gap, so the eye can find
    // the cause of a zone without hunting.
    const gapMarkers: SeriesMarker<Time>[] = overlays.fvg
      ? detectFairValueGaps(candles, { minSizePercent: 0.3 })
          .filter((g) => !g.filled)
          .map((g) => ({
            time: g.time as Time,
            position: g.direction === "bullish" ? "belowBar" : "aboveBar",
            color: g.direction === "bullish" ? "#10b981" : "#f43f5e",
            shape: g.direction === "bullish" ? "arrowUp" : "arrowDown",
            text: "",
          }))
      : [];

    markers.setMarkers(gapMarkers);
    chartRef.current?.timeScale().fitContent();
  }, [candles, overlays, emaFast, emaSlow]);

  return (
    <div
      ref={containerRef}
      style={{ height }}
      className="w-full"
      // The canvas carries no accessible content; the structure list beneath
      // the chart is the text equivalent.
      role="img"
      aria-label="Price chart with structure overlays"
    />
  );
}

/** Drops warm-up nulls — Lightweight Charts wants a gap-free ascending series. */
function toLineData(candles: Candle[], series: (number | null)[]) {
  const out: { time: Time; value: number }[] = [];
  for (let i = 0; i < series.length; i++) {
    const value = series[i];
    if (value == null) continue;
    out.push({ time: candles[i].time as Time, value });
  }
  return out;
}
