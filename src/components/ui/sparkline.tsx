import { cn } from "@/lib/utils";

/**
 * Inline trend line for watchlist rows and stat cards.
 *
 * Hand-rolled SVG rather than Recharts: these render in a table with dozens of
 * instances, and a chart library per row would be an absurd amount of client
 * JS for a shape that is nine lines of path math. Renders on the server.
 */
export function Sparkline({
  data,
  direction,
  width = 88,
  height = 28,
  className,
}: {
  data: number[];
  /** Overrides the color; defaults to comparing last point against first. */
  direction?: "up" | "down";
  width?: number;
  height?: number;
  className?: string;
}) {
  if (data.length < 2) return null;

  const min = Math.min(...data);
  const max = Math.max(...data);
  // Guard against a perfectly flat series collapsing the divisor to zero.
  const span = max - min || 1;
  const stepX = width / (data.length - 1);
  // Inset by 1px top and bottom so the stroke isn't clipped at the extremes.
  const toY = (v: number) => height - 1 - ((v - min) / span) * (height - 2);

  const points = data.map((v, i) => `${i * stepX},${toY(v)}`);
  const line = `M${points.join(" L")}`;
  const area = `${line} L${width},${height} L0,${height} Z`;

  const up = direction
    ? direction === "up"
    : data[data.length - 1] >= data[0];
  const stroke = up ? "var(--color-gain)" : "var(--color-loss)";
  const gradientId = `spark-${up ? "up" : "down"}`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      fill="none"
      aria-hidden
      preserveAspectRatio="none"
      className={cn("overflow-visible", className)}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity={0.28} />
          <stop offset="100%" stopColor={stroke} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradientId})`} />
      <path
        d={line}
        stroke={stroke}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
