import type { Metadata } from "next";
import { BellRing, History, Radio } from "lucide-react";
import { Card, CardHeader, EmptyState } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Stagger, StaggerItem } from "@/components/ui/motion";
import { RuleBuilder } from "@/components/alerts/rule-builder";
import { RuleList } from "@/components/alerts/rule-list";
import { listAlertEvents, listAlertRules } from "@/lib/alerts/queries";
import { markAlertsRead } from "@/lib/alerts/actions";
import { isTelegramConfigured } from "@/lib/notifications/telegram";
import { formatCurrency } from "@/lib/format";

export const metadata: Metadata = { title: "Alerts" };

export default async function AlertsPage() {
  const [rules, events] = await Promise.all([
    listAlertRules(),
    listAlertEvents(),
  ]);

  const active = rules.filter((r) => r.enabled).length;
  const unread = events.filter((e) => !e.read).length;

  return (
    <div className="mx-auto w-full max-w-7xl">
      <Stagger className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <StaggerItem className="flex flex-col gap-4">
          <Card>
            <CardHeader
              title="Your rules"
              icon={Radio}
              hint={`${active} active of ${rules.length}`}
            />
            <RuleList rules={rules} />
          </Card>

          <Card>
            <CardHeader
              title="Recent triggers"
              icon={History}
              hint={unread > 0 ? `${unread} unread` : "All read"}
              action={
                unread > 0 ? (
                  <form action={markAlertsRead}>
                    <Button type="submit" size="sm" variant="ghost">
                      Mark all read
                    </Button>
                  </form>
                ) : null
              }
            />

            {events.length === 0 ? (
              <EmptyState
                icon={BellRing}
                title="Nothing has fired yet"
                description="Triggers appear here once the evaluator runs against your rules."
              />
            ) : (
              <ul className="divide-y divide-border-subtle">
                {events.map((event) => (
                  <li key={event.id} className="px-5 py-3.5">
                    <div className="flex items-start gap-2">
                      <p className="text-sm font-medium">{event.title}</p>
                      {!event.read && (
                        <span
                          className="mt-1.5 size-1.5 shrink-0 rounded-full bg-gain"
                          aria-label="Unread"
                        />
                      )}
                      <span className="ml-auto shrink-0 font-mono text-xs text-ink-muted tabular">
                        {event.price === null
                          ? ""
                          : formatCurrency(event.price)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {event.detail}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <Badge
                        tone={
                          event.severity === "critical"
                            ? "loss"
                            : event.severity === "warning"
                              ? "warn"
                              : "info"
                        }
                      >
                        {event.symbol}
                      </Badge>
                      <span className="text-[11px] text-ink-faint">
                        {new Date(event.createdAt).toISOString().slice(0, 16).replace("T", " ")} UTC
                        {event.deliveredTo.includes("telegram") &&
                          " · sent to Telegram"}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </StaggerItem>

        <StaggerItem>
          <RuleBuilder telegramAvailable={isTelegramConfigured} />

          <p className="mt-3 px-1 text-[11px] leading-relaxed text-ink-faint">
            Rules are evaluated by a scheduled job hitting{" "}
            <code className="font-mono">POST /api/alerts/evaluate</code>. Point a
            cron at it with your <code className="font-mono">CRON_SECRET</code> as
            a bearer token — as often as your shortest timeframe warrants.
          </p>
        </StaggerItem>
      </Stagger>
    </div>
  );
}
