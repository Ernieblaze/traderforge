"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Loader2, Plus } from "lucide-react";
import {
  ALERT_KIND_META,
  DEFAULT_PARAMS,
  type AlertKind,
} from "@/lib/alerts/rules";
import { createAlertRule } from "@/lib/alerts/actions";
import { TIMEFRAMES } from "@/lib/analysis/types";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardBody, CardFooter } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const KINDS = Object.keys(ALERT_KIND_META) as AlertKind[];

/**
 * Rule builder.
 *
 * The kind selector is the only piece of client state — it decides which
 * parameter inputs to render. Everything else is an uncontrolled form field
 * posted to a Server Action, so the form works without JavaScript and there's
 * no duplicate copy of the values in React state to drift out of sync.
 *
 * Parameter inputs are namespaced `param.<name>` so the action can collect
 * them generically and hand them to `parseParams` for the kind.
 */
export function RuleBuilder({
  telegramAvailable,
}: {
  telegramAvailable: boolean;
}) {
  const [kind, setKind] = useState<AlertKind>("price_cross");

  return (
    <form
      action={async (formData) => {
        await createAlertRule(formData);
      }}
    >
      <Card>
        <CardHeader title="New alert" hint={ALERT_KIND_META[kind].description} />

        <CardBody className="flex flex-col gap-4">
          {/* Kind picker */}
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {KINDS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setKind(option)}
                aria-pressed={kind === option}
                className={cn(
                  "rounded-lg px-3 py-2 text-left text-xs font-medium ring-1 transition-colors",
                  kind === option
                    ? "bg-gain-soft text-gain ring-gain/30"
                    : "text-ink-muted ring-border-subtle hover:text-ink hover:ring-border-strong",
                )}
              >
                {ALERT_KIND_META[option].label}
              </button>
            ))}
          </div>
          <input type="hidden" name="kind" value={kind} />

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Symbol">
              <input
                name="symbol"
                required
                placeholder="BTC"
                autoComplete="off"
                className={inputClass}
              />
            </Field>
            <Field label="Timeframe">
              <select name="timeframe" defaultValue="1h" className={inputClass}>
                {TIMEFRAMES.map((tf) => (
                  <option key={tf} value={tf}>
                    {tf}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <ParamFields kind={kind} />

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Severity">
              <select name="severity" defaultValue="info" className={inputClass}>
                <option value="info">Info</option>
                <option value="warning">Warning</option>
                <option value="critical">Critical</option>
              </select>
            </Field>
            <Field
              label="Cooldown (minutes)"
              hint="Suppresses repeat fires"
            >
              <input
                name="cooldownMinutes"
                type="number"
                min="0"
                defaultValue="60"
                className={inputClass}
              />
            </Field>
          </div>

          <Field label="Name (optional)">
            <input
              name="name"
              placeholder="BTC reclaim of 70k"
              autoComplete="off"
              className={inputClass}
            />
          </Field>

          <label
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm ring-1 ring-border-subtle",
              !telegramAvailable && "opacity-50",
            )}
          >
            <input
              type="checkbox"
              name="notifyTelegram"
              disabled={!telegramAvailable}
              className="size-4 accent-[var(--color-gain)]"
            />
            <span>
              Send to Telegram
              {!telegramAvailable && (
                <span className="block text-[11px] text-ink-faint">
                  Add TELEGRAM_BOT_TOKEN and your chat id in Settings first.
                </span>
              )}
            </span>
          </label>
        </CardBody>

        <CardFooter>
          <SubmitButton />
        </CardFooter>
      </Card>
    </form>
  );
}

/** Kind-specific parameters. Names are prefixed so the action can find them. */
function ParamFields({ kind }: { kind: AlertKind }) {
  switch (kind) {
    case "price_cross": {
      const d = DEFAULT_PARAMS.price_cross;
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Price level">
            <input
              name="param.price"
              type="number"
              step="any"
              required
              className={inputClass}
            />
          </Field>
          <Field label="Direction">
            <select
              name="param.direction"
              defaultValue={d.direction}
              className={inputClass}
            >
              <option value="above">Crosses above</option>
              <option value="below">Crosses below</option>
            </select>
          </Field>
        </div>
      );
    }

    case "rsi": {
      const d = DEFAULT_PARAMS.rsi;
      return (
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Period">
            <input
              name="param.period"
              type="number"
              min="2"
              defaultValue={d.period}
              className={inputClass}
            />
          </Field>
          <Field label="Threshold">
            <input
              name="param.threshold"
              type="number"
              min="1"
              max="99"
              defaultValue={d.threshold}
              className={inputClass}
            />
          </Field>
          <Field label="Direction">
            <select
              name="param.direction"
              defaultValue={d.direction}
              className={inputClass}
            >
              <option value="above">Crosses above</option>
              <option value="below">Crosses below</option>
            </select>
          </Field>
        </div>
      );
    }

    case "ema_cross": {
      const d = DEFAULT_PARAMS.ema_cross;
      return (
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Fast EMA">
            <input
              name="param.fast"
              type="number"
              min="2"
              defaultValue={d.fast}
              className={inputClass}
            />
          </Field>
          <Field label="Slow EMA">
            <input
              name="param.slow"
              type="number"
              min="2"
              defaultValue={d.slow}
              className={inputClass}
            />
          </Field>
          <Field label="Direction">
            <select
              name="param.direction"
              defaultValue={d.direction}
              className={inputClass}
            >
              <option value="above">Golden cross</option>
              <option value="below">Death cross</option>
            </select>
          </Field>
        </div>
      );
    }

    case "fvg": {
      const d = DEFAULT_PARAMS.fvg;
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Direction">
            <select
              name="param.direction"
              defaultValue={d.direction}
              className={inputClass}
            >
              <option value="any">Either</option>
              <option value="bullish">Bullish only</option>
              <option value="bearish">Bearish only</option>
            </select>
          </Field>
          <Field label="Minimum size (%)" hint="Filters out noise">
            <input
              name="param.minSizePercent"
              type="number"
              step="0.05"
              min="0"
              defaultValue={d.minSizePercent}
              className={inputClass}
            />
          </Field>
        </div>
      );
    }

    case "order_block": {
      const d = DEFAULT_PARAMS.order_block;
      return (
        <Field label="Direction">
          <select
            name="param.direction"
            defaultValue={d.direction}
            className={inputClass}
          >
            <option value="any">Either</option>
            <option value="bullish">Bullish only</option>
            <option value="bearish">Bearish only</option>
          </select>
        </Field>
      );
    }

    case "volume_spike": {
      const d = DEFAULT_PARAMS.volume_spike;
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Multiple of average">
            <input
              name="param.multiple"
              type="number"
              step="0.1"
              min="1.1"
              defaultValue={d.multiple}
              className={inputClass}
            />
          </Field>
          <Field label="Lookback bars">
            <input
              name="param.lookback"
              type="number"
              min="3"
              defaultValue={d.lookback}
              className={inputClass}
            />
          </Field>
        </div>
      );
    }
  }
}

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" variant="primary" disabled={pending} className="ml-auto">
      {pending ? <Loader2 className="animate-spin" /> : <Plus />}
      {pending ? "Creating…" : "Create alert"}
    </Button>
  );
}

const inputClass =
  "w-full rounded-lg bg-canvas px-3 py-2 text-sm text-ink ring-1 ring-border-subtle transition-colors placeholder:text-ink-faint hover:ring-border-strong focus:outline-none focus:ring-2 focus:ring-gain";

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-ink-muted">
        {label}
        {hint && <span className="ml-1.5 text-ink-faint">{hint}</span>}
      </span>
      {children}
    </label>
  );
}
