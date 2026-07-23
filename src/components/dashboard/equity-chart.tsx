"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { format, parseISO } from "date-fns";
import { formatCurrency } from "@/lib/format";
import type { EquityPoint } from "@/types";

/**
 * Account equity over time.
 *
 * Colors come from the CSS theme tokens rather than hard-coded hexes, so the
 * chart stays in sync if the palette in `globals.css` changes.
 */
export function EquityChart({ data }: { data: EquityPoint[] }) {
  const gaining = data.at(-1)!.equity >= data[0].equity;
  const stroke = gaining ? "var(--color-gain)" : "var(--color-loss)";

  return (
    <div className="h-64 w-full px-2 pb-2 pt-4 sm:h-72">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="equityFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={stroke} stopOpacity={0.35} />
              <stop offset="100%" stopColor={stroke} stopOpacity={0} />
            </linearGradient>
          </defs>

          <CartesianGrid
            strokeDasharray="3 3"
            stroke="var(--color-border-subtle)"
            vertical={false}
          />
          <XAxis
            dataKey="date"
            tickFormatter={(d: string) => format(parseISO(d), "MMM d")}
            tick={{ fill: "var(--color-ink-faint)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            minTickGap={40}
          />
          <YAxis
            domain={["dataMin - 4000", "dataMax + 4000"]}
            tickFormatter={(v: number) => formatCurrency(v, true)}
            tick={{ fill: "var(--color-ink-faint)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={56}
          />
          <Tooltip
            cursor={{ stroke: "var(--color-border-strong)", strokeWidth: 1 }}
            content={<EquityTooltip />}
          />
          <Area
            type="monotone"
            dataKey="equity"
            stroke={stroke}
            strokeWidth={2}
            fill="url(#equityFill)"
            // Draws the line on once, then stays put on re-render.
            animationDuration={900}
            animationEasing="ease-out"
            dot={false}
            activeDot={{ r: 4, strokeWidth: 0, fill: stroke }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function EquityTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { value: number }[];
  label?: string;
}) {
  if (!active || !payload?.length || !label) return null;

  return (
    <div className="rounded-lg border border-border-strong bg-elevated px-3 py-2 shadow-xl">
      <p className="text-[11px] text-ink-faint">
        {format(parseISO(label), "EEE, MMM d yyyy")}
      </p>
      <p className="font-mono text-sm font-semibold tabular">
        {formatCurrency(payload[0].value)}
      </p>
    </div>
  );
}
