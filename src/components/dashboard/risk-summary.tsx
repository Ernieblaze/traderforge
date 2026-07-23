import Link from "next/link";
import { ChevronRight, Gauge, Layers, TriangleAlert } from "lucide-react";
import { Card, CardHeader, CardBody, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Meter, toneForUsage } from "@/components/ui/meter";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/format";
import type { RiskSummary as RiskSummaryData } from "@/types";

/**
 * Exposure and limit usage at a glance.
 *
 * Each limit shows the raw numbers next to the bar — a bar alone tells you
 * "quite full" when what you need to decide is whether you have $2,320 of
 * daily loss budget left.
 */
export function RiskSummary({ risk }: { risk: RiskSummaryData }) {
  const marginTotal = risk.marginUsed + risk.marginAvailable;
  const marginPct = (risk.marginUsed / marginTotal) * 100;
  const lossPct = (risk.dailyLossUsed / risk.dailyLossLimit) * 100;

  return (
    <Card className="flex h-full flex-col">
      <CardHeader
        title="Risk"
        icon={Gauge}
        hint={`${risk.openPositions} open positions`}
        action={<RiskBadge score={risk.score} />}
      />

      <CardBody className="flex flex-1 flex-col gap-5">
        <div className="flex items-center gap-4">
          <RiskDial score={risk.score} />
          <p className="text-xs leading-relaxed text-ink-muted">
            {riskCopy(risk.score)}
          </p>
        </div>

        <div className="flex flex-col gap-4">
          <LimitRow
            label="Margin used"
            used={formatCurrency(risk.marginUsed, true)}
            limit={formatCurrency(marginTotal, true)}
            pct={marginPct}
          />
          <LimitRow
            label="Daily loss"
            used={formatCurrency(risk.dailyLossUsed)}
            limit={formatCurrency(risk.dailyLossLimit)}
            pct={lossPct}
          />
          <LimitRow
            label="Largest position"
            used={`${risk.largestPositionPercent}%`}
            limit="25% cap"
            pct={(risk.largestPositionPercent / 25) * 100}
            note={
              risk.largestPositionPercent > 25
                ? "Over your concentration rule"
                : undefined
            }
          />
        </div>
      </CardBody>

      <CardFooter>
        <Layers className="size-3.5 text-ink-faint" />
        <span className="text-xs text-ink-faint">Limits from your plan</span>
        <Button asChild variant="ghost" size="sm" className="ml-auto">
          <Link href="/settings">
            Adjust
            <ChevronRight />
          </Link>
        </Button>
      </CardFooter>
    </Card>
  );
}

function LimitRow({
  label,
  used,
  limit,
  pct,
  note,
}: {
  label: string;
  used: string;
  limit: string;
  pct: number;
  note?: string;
}) {
  const tone = toneForUsage(pct);

  return (
    <div>
      <div className="mb-1.5 flex items-baseline gap-2">
        <span className="text-xs font-medium text-ink-muted">{label}</span>
        <span className="ml-auto font-mono text-xs tabular">
          {used}
          <span className="text-ink-faint"> / {limit}</span>
        </span>
      </div>
      <Meter value={pct} tone={tone} label={`${label} usage`} />
      {note && (
        <p className="mt-1.5 flex items-center gap-1 text-[11px] text-loss">
          <TriangleAlert className="size-3" />
          {note}
        </p>
      )}
    </div>
  );
}

/** Radial score dial. Pure SVG so it renders on the server with no JS. */
function RiskDial({ score }: { score: number }) {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  // Three-quarter arc (270°) — the open gap at the bottom reads as a gauge.
  const arc = circumference * 0.75;
  const filled = arc * (score / 100);

  const stroke =
    score >= 75
      ? "var(--color-loss)"
      : score >= 50
        ? "var(--color-warn)"
        : "var(--color-gain)";

  return (
    <div className="relative shrink-0">
      <svg width="72" height="72" viewBox="0 0 72 72" aria-hidden>
        <g transform="rotate(135 36 36)">
          <circle
            cx="36"
            cy="36"
            r={radius}
            fill="none"
            stroke="var(--color-elevated)"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={`${arc} ${circumference}`}
          />
          <circle
            cx="36"
            cy="36"
            r={radius}
            fill="none"
            stroke={stroke}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={`${filled} ${circumference}`}
          />
        </g>
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <span className="font-mono text-lg font-semibold tabular">{score}</span>
      </div>
      <span className="sr-only">Risk score {score} out of 100</span>
    </div>
  );
}

function RiskBadge({ score }: { score: number }) {
  const { tone, label } =
    score >= 75
      ? ({ tone: "loss", label: "High" } as const)
      : score >= 50
        ? ({ tone: "warn", label: "Elevated" } as const)
        : ({ tone: "gain", label: "Healthy" } as const);

  return <Badge tone={tone}>{label}</Badge>;
}

function riskCopy(score: number) {
  if (score >= 75)
    return "Exposure is heavy relative to your limits. Consider trimming before adding new positions.";
  if (score >= 50)
    return "Comfortable, but concentration is climbing. Watch your largest position.";
  return "Well inside your limits. Room to add if a setup appears.";
}
