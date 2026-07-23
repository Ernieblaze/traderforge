import Link from "next/link";
import {
  AlertTriangle,
  BellRing,
  ChevronRight,
  Info,
  ShieldAlert,
} from "lucide-react";
import { Card, CardHeader, CardFooter, EmptyState } from "@/components/ui/card";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Alert, AlertSeverity } from "@/types";
import { cn } from "@/lib/utils";

/** Severity drives icon, badge tone and left rail color in one place. */
const SEVERITY: Record<
  AlertSeverity,
  { icon: typeof Info; tone: BadgeTone; rail: string; label: string }
> = {
  critical: {
    icon: ShieldAlert,
    tone: "loss",
    rail: "bg-loss",
    label: "Critical",
  },
  warning: {
    icon: AlertTriangle,
    tone: "warn",
    rail: "bg-warn",
    label: "Warning",
  },
  info: { icon: Info, tone: "info", rail: "bg-info", label: "Info" },
};

/**
 * The "what needs my attention right now" panel.
 *
 * Deliberately the first thing on the page after the stat row: on a trading
 * dashboard, an alert that a stop is about to trigger outranks any metric.
 */
export function QuickAlerts({ alerts }: { alerts: Alert[] }) {
  const unread = alerts.filter((a) => !a.read).length;

  return (
    <Card className="flex h-full flex-col">
      <CardHeader
        title="Needs attention"
        icon={BellRing}
        hint={unread > 0 ? `${unread} unread` : "All caught up"}
        action={
          unread > 0 ? (
            <Badge tone="loss">{unread} new</Badge>
          ) : (
            <Badge tone="gain">Clear</Badge>
          )
        }
      />

      {alerts.length === 0 ? (
        <EmptyState
          icon={BellRing}
          title="No alerts"
          description="Price and risk alerts you create will surface here."
          action={
            <Button asChild size="sm" variant="outline">
              <Link href="/alerts">Create an alert</Link>
            </Button>
          }
        />
      ) : (
        <ul className="flex-1 divide-y divide-border-subtle">
          {alerts.slice(0, 4).map((alert) => (
            <AlertRow key={alert.id} alert={alert} />
          ))}
        </ul>
      )}

      <CardFooter>
        <Button asChild variant="ghost" size="sm" className="ml-auto">
          <Link href="/alerts">
            View all alerts
            <ChevronRight />
          </Link>
        </Button>
      </CardFooter>
    </Card>
  );
}

function AlertRow({ alert }: { alert: Alert }) {
  const { icon: Icon, tone, rail, label } = SEVERITY[alert.severity];

  return (
    <li>
      <Link
        href={`/alerts#${alert.id}`}
        className="group relative flex gap-3 px-5 py-3.5 transition-colors hover:bg-elevated/50"
      >
        {/* Severity rail grows on hover — motion without a layout shift. */}
        <span
          className={cn(
            "absolute inset-y-0 left-0 w-0.5 origin-center scale-y-50 opacity-70 transition-transform duration-300 ease-[var(--ease-out-expo)] group-hover:scale-y-100",
            rail,
          )}
        />

        <Icon
          className={cn(
            "mt-0.5 size-4 shrink-0",
            alert.severity === "critical"
              ? "text-loss"
              : alert.severity === "warning"
                ? "text-warn"
                : "text-info",
          )}
        />

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-sm font-medium">{alert.title}</p>
            {!alert.read && (
              <span
                className="size-1.5 shrink-0 rounded-full bg-gain"
                aria-label="Unread"
              />
            )}
          </div>
          <p className="mt-0.5 line-clamp-2 text-xs text-ink-muted">
            {alert.detail}
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            <Badge tone={tone}>{alert.symbol}</Badge>
            <span className="text-[11px] text-ink-faint">
              {label} · {alert.when}
            </span>
          </div>
        </div>

        <ChevronRight className="mt-0.5 size-4 shrink-0 text-ink-faint transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-ink-muted" />
      </Link>
    </li>
  );
}
