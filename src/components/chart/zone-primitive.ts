import type {
  IChartApi,
  ISeriesApi,
  ISeriesPrimitive,
  IPrimitivePaneRenderer,
  IPrimitivePaneView,
  SeriesAttachedParameter,
  SeriesType,
  Time,
} from "lightweight-charts";

/**
 * Rectangle overlay for price zones (fair value gaps, order blocks).
 *
 * Lightweight Charts has no built-in box shape, so this is a **series
 * primitive**: the library hands us the canvas each frame and we draw into it
 * using the chart's own coordinate conversions. That is what keeps the zones
 * pinned to price and time as the user pans and zooms — drawing an absolutely
 * positioned <div> over the canvas would drift on the first scroll.
 */

export type Zone = {
  /** Left edge, unix seconds. */
  from: number;
  /** Right edge; `null` extends the zone to the current right edge. */
  to: number | null;
  top: number;
  bottom: number;
  /** Fill color (include alpha). */
  fill: string;
  /** Border color. */
  stroke: string;
  label?: string;
};

export class ZonePrimitive implements ISeriesPrimitive<Time> {
  private zones: Zone[];
  private chart: IChartApi | null = null;
  private series: ISeriesApi<SeriesType, Time> | null = null;
  private requestUpdate?: () => void;
  private readonly views: IPrimitivePaneView[];

  constructor(zones: Zone[] = []) {
    this.zones = zones;
    // The library caches views by array identity, so this must be a stable
    // reference — rebuilding it per call would force a redraw every frame.
    this.views = [
      {
        // Behind the candles: a zone is context, and it must never obscure
        // the price action the trader is actually reading.
        zOrder: () => "bottom",
        renderer: () => this.renderer(),
      },
    ];
  }

  attached(param: SeriesAttachedParameter<Time, SeriesType>) {
    this.chart = param.chart;
    this.series = param.series;
    this.requestUpdate = param.requestUpdate;
  }

  detached() {
    this.chart = null;
    this.series = null;
    this.requestUpdate = undefined;
  }

  paneViews() {
    return this.views;
  }

  /** Swap the zone set (e.g. when the user toggles an overlay). */
  setZones(zones: Zone[]) {
    this.zones = zones;
    this.requestUpdate?.();
  }

  private renderer(): IPrimitivePaneRenderer | null {
    const chart = this.chart;
    const series = this.series;
    if (!chart || !series || this.zones.length === 0) return null;

    const zones = this.zones;

    return {
      draw(target) {
        // Media coordinate space = CSS pixels, so we don't have to multiply
        // every value by the device pixel ratio ourselves.
        target.useMediaCoordinateSpace((scope) => {
          const ctx = scope.context;
          const timeScale = chart.timeScale();

          for (const zone of zones) {
            const yTop = series.priceToCoordinate(zone.top);
            const yBottom = series.priceToCoordinate(zone.bottom);
            const xFrom = timeScale.timeToCoordinate(zone.from as Time);
            if (yTop === null || yBottom === null || xFrom === null) continue;

            // An open-ended zone runs to the right edge of the pane.
            const xTo =
              zone.to === null
                ? scope.mediaSize.width
                : (timeScale.timeToCoordinate(zone.to as Time) ??
                  scope.mediaSize.width);

            const width = Math.max(xTo - xFrom, 1);
            const height = Math.max(yBottom - yTop, 1);

            ctx.fillStyle = zone.fill;
            ctx.fillRect(xFrom, yTop, width, height);

            ctx.strokeStyle = zone.stroke;
            ctx.lineWidth = 1;
            // Half-pixel offset keeps a 1px stroke crisp instead of blurred
            // across two device pixels.
            ctx.strokeRect(xFrom + 0.5, yTop + 0.5, width - 1, height - 1);

            // Only label zones with room for the text.
            if (zone.label && height > 14 && width > 46) {
              ctx.fillStyle = zone.stroke;
              ctx.font =
                "10px ui-monospace, SFMono-Regular, Menlo, monospace";
              ctx.textBaseline = "top";
              ctx.fillText(zone.label, xFrom + 4, yTop + 3);
            }
          }
        });
      },
    };
  }
}
