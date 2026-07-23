import { BellOff, Send, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/card";
import { deleteAlertRule, toggleAlertRule } from "@/lib/alerts/actions";
import { ALERT_KIND_META, describeRule, type AlertRule } from "@/lib/alerts/rules";
import { cn } from "@/lib/utils";

/**
 * Configured alert rules.
 *
 * Each control is its own tiny `<form>` bound to a Server Action rather than an
 * onClick handler — the list stays a Server Component with zero client JS, and
 * enable/delete still work if scripting fails.
 */
export function RuleList({ rules }: { rules: AlertRule[] }) {
  if (rules.length === 0) {
    return (
      <EmptyState
        icon={BellOff}
        title="No alerts configured"
        description="Create a rule and the evaluator will watch that symbol for you around the clock."
      />
    );
  }

  return (
    <ul className="divide-y divide-border-subtle">
      {rules.map((rule) => (
        <li
          key={rule.id}
          className={cn(
            "flex flex-wrap items-center gap-3 px-5 py-3.5 transition-opacity",
            !rule.enabled && "opacity-50",
          )}
        >
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
              {rule.name}
              <Badge tone={severityTone(rule.severity)}>{rule.severity}</Badge>
              {rule.notifyTelegram && (
                <Badge tone="info">
                  <Send />
                  Telegram
                </Badge>
              )}
            </p>
            <p className="mt-0.5 text-xs text-ink-muted">
              {describeRule(rule)}
            </p>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-ink-faint">
              <span className="font-mono">{rule.symbol}</span>
              <span>·</span>
              <span className="font-mono">{rule.timeframe}</span>
              <span>·</span>
              <span>{ALERT_KIND_META[rule.kind].label}</span>
              <span>·</span>
              <span>{rule.cooldownMinutes}m cooldown</span>
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <form action={toggleAlertRule}>
              <input type="hidden" name="id" value={rule.id} />
              {/* Posts the state we want *after* the toggle. */}
              <input
                type="hidden"
                name="enabled"
                value={String(!rule.enabled)}
              />
              <Button type="submit" size="sm" variant="secondary">
                {rule.enabled ? "Pause" : "Enable"}
              </Button>
            </form>

            <form action={deleteAlertRule}>
              <input type="hidden" name="id" value={rule.id} />
              <Button
                type="submit"
                size="icon"
                variant="ghost"
                aria-label={`Delete ${rule.name}`}
                className="text-ink-faint hover:text-loss"
              >
                <Trash2 />
              </Button>
            </form>
          </div>
        </li>
      ))}
    </ul>
  );
}

function severityTone(severity: AlertRule["severity"]) {
  return severity === "critical"
    ? "loss"
    : severity === "warning"
      ? "warn"
      : "info";
}
