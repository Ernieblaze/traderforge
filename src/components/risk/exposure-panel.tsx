import { Flame, ShieldAlert, Wallet } from "lucide-react";
import { Card, CardHeader, CardBody, EmptyState } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Meter, toneForUsage } from "@/components/ui/meter";
import type { ExposureSummary, LimitCheck } from "@/lib/risk/calculator";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Open exposure and limit usage.
 *
 * Reads the journal's still-open trades — this is the payoff for making the
 * journal the system of record: exposure is computed from positions the trader
 * already logged rather than from a second, separately-maintained list that
 * would immediately drift.
 */
export function ExposurePanel({
  exposure,
  limits,
  balance,
}: {
  exposure: ExposureSummary;
  limits: LimitCheck[];
  balance: number;
}) {
  return (
    <Card className="flex h-full flex-col">
      <CardHeader
        title="Open exposure"
        icon={Wallet}
        hint={`${exposure.positions.length} position${exposure.positions.length === 1 ? "" : "s"}`}
        action={
          <Badge tone={toneForHeat(exposure.openRiskPercent)}>
            <Flame />
            {exposure.openRiskPercent.toFixed(1)}% heat
          </Badge>
        }
      />

      <CardBody className="flex flex-col gap-4">
        {/* Portfolio heat gets its own callout — it's the number that
            explains bad weeks, and almost nobody computes it. */}
        <div className="rounded-xl bg-canvas/60 p-4 ring-1 ring-border-subtle">
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-faint">
            If every stop filled at once
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular text-loss">
            −{formatCurrency(exposure.totalOpenRisk)}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {exposure.openRiskPercent.toFixed(2)}% of your{" "}
            {formatCurrency(balance)} account across{" "}
            {exposure.positions.length} open position
            {exposure.positions.length === 1 ? "" : "s"}.
          </p>

          {exposure.positionsWithoutStop > 0 && (
            <p className="mt-2.5 flex items-start gap-2 rounded-lg bg-loss-soft px-3 py-2 text-xs text-loss ring-1 ring-inset ring-loss/25">
              <ShieldAlert className="mt-px size-3.5 shrink-0" />
              <span>
                {exposure.positionsWithoutStop} position
                {exposure.positionsWithoutStop === 1 ? " has" : "s have"} no
                stop recorded, so that figure is a floor — the real downside is
                unbounded.
              </span>
            </p>
          )}
        </div>

        {limits.length > 0 && (
          <div className="flex flex-col gap-3.5">
            {limits.map((limit) => (
              <div key={limit.id}>
                <div className="mb-1.5 flex items-baseline gap-2">
                  <span className="text-xs font-medium text-ink-muted">
                    {limit.label}
                  </span>
                  <span className="ml-auto font-mono text-xs tabular">
                    {formatCurrency(limit.used)}
                    <span className="text-ink-faint">
                      {" "}
                      / {formatCurrency(limit.limit)}
                    </span>
                  </span>
                </div>
                <Meter
                  value={Math.min(limit.usagePercent, 100)}
                  tone={
                    limit.breached ? "loss" : toneForUsage(limit.usagePercent)
                  }
                  label={`${limit.label} usage`}
                />
                <p
                  className={cn(
                    "mt-1 text-[11px]",
                    limit.breached ? "text-loss" : "text-ink-faint",
                  )}
                >
                  {limit.breached && "Over limit — "}
                  {limit.hint}
                </p>
              </div>
            ))}
          </div>
        )}
      </CardBody>

      {exposure.positions.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="No open positions"
          description="Trades logged without an exit price appear here as live exposure."
        />
      ) : (
        <ul className="divide-y divide-border-subtle border-t border-border-subtle">
          {exposure.positions.map((position) => (
            <li
              key={position.tradeId}
              className="flex items-center gap-3 px-5 py-2.5"
            >
              <Badge tone={position.side === "long" ? "gain" : "loss"}>
                {position.side}
              </Badge>
              <span className="text-sm font-medium">{position.symbol}</span>
              <span className="ml-auto text-right">
                <span className="block font-mono text-xs tabular">
                  {formatCurrency(position.notional)}
                </span>
                <span
                  className={cn(
                    "block font-mono text-[11px] tabular",
                    position.openRisk === null ? "text-loss" : "text-ink-faint",
                  )}
                >
                  {position.openRisk === null
                    ? "no stop"
                    : `risk ${formatCurrency(position.openRisk)}`}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function toneForHeat(percent: number) {
  if (percent >= 6) return "loss";
  if (percent >= 3) return "warn";
  return "gain";
}
