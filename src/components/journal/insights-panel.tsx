import {
  Brain,
  CheckCircle2,
  Info,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { Card, CardHeader, CardBody } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Insight, InsightReport } from "@/lib/journal/insights";
import type { AiNarrative } from "@/lib/journal/ai";
import { cn } from "@/lib/utils";

const TONE = {
  positive: { icon: CheckCircle2, className: "text-gain", ring: "ring-gain/25" },
  negative: { icon: TriangleAlert, className: "text-loss", ring: "ring-loss/25" },
  neutral: { icon: Info, className: "text-info", ring: "ring-info/25" },
} as const;

/**
 * Performance analysis.
 *
 * Two layers, visually distinguished on purpose: the deterministic findings
 * are labelled as computed from the trade log, and the Claude narrative — when
 * enabled — is labelled as written. A reader should never be unsure which
 * numbers came from arithmetic and which came from a model.
 */
export function InsightsPanel({
  report,
  narrative,
}: {
  report: InsightReport;
  narrative: AiNarrative | null;
}) {
  return (
    <Card className="flex h-full flex-col">
      <CardHeader
        title="Performance analysis"
        icon={Brain}
        hint={report.headline}
        action={
          <Badge tone={report.sufficientData ? "gain" : "neutral"}>
            {report.stats.closedTrades} closed
          </Badge>
        }
      />

      {narrative && (
        <div className="border-b border-border-subtle bg-gradient-to-br from-gold/[0.06] to-transparent px-5 py-4">
          <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-gold">
            <Sparkles className="size-3.5" />
            Coach summary
          </p>
          <p className="text-sm font-medium leading-relaxed">
            {narrative.headline}
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
            {narrative.summary}
          </p>

          {narrative.priorities.length > 0 && (
            <ol className="mt-3 flex flex-col gap-2">
              {narrative.priorities.map((priority, index) => (
                <li key={priority.title} className="flex gap-2.5 text-sm">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-gold/15 font-mono text-[11px] font-bold text-gold">
                    {index + 1}
                  </span>
                  <span>
                    <span className="font-medium">{priority.title}</span>
                    <span className="block text-xs text-ink-faint">
                      {priority.why}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          )}

          <p className="mt-3 text-xs italic text-ink-muted">
            {narrative.encouragement}
          </p>
        </div>
      )}

      <CardBody className="flex flex-1 flex-col gap-3">
        <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-faint">
          Computed from your log
        </p>
        {report.insights.map((insight) => (
          <InsightRow key={insight.id} insight={insight} />
        ))}
      </CardBody>
    </Card>
  );
}

function InsightRow({ insight }: { insight: Insight }) {
  const { icon: Icon, className, ring } = TONE[insight.tone];

  return (
    <div
      className={cn(
        "rounded-lg bg-canvas/40 p-3 ring-1 ring-inset transition-colors",
        ring,
      )}
    >
      <p className="flex items-start gap-2 text-sm font-medium">
        <Icon className={cn("mt-0.5 size-4 shrink-0", className)} />
        {insight.title}
      </p>
      <p className="mt-1 pl-6 text-xs leading-relaxed text-ink-muted">
        {insight.detail}
      </p>
      {insight.action && (
        <p className="mt-1.5 pl-6 text-xs font-medium text-ink">
          → {insight.action}
        </p>
      )}
    </div>
  );
}
