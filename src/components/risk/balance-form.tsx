"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { AlertTriangle, Check, Loader2, SlidersHorizontal } from "lucide-react";
import { saveRiskSettings, type RiskFormState } from "@/lib/risk/actions";
import type { RiskSettings } from "@/lib/risk/calculator";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardBody, CardFooter } from "@/components/ui/card";

/**
 * Risk profile form.
 *
 * These five numbers are the inputs every other panel on the page computes
 * from, so they sit at the top rather than behind a settings link — the whole
 * dashboard is meaningless until the balance is set.
 */
export function BalanceForm({ settings }: { settings: RiskSettings }) {
  const [state, formAction] = useActionState<RiskFormState, FormData>(
    saveRiskSettings,
    { error: null, saved: false },
  );

  return (
    <form action={formAction}>
      <Card>
        <CardHeader
          title="Risk profile"
          icon={SlidersHorizontal}
          hint="Every figure on this page is derived from these"
        />

        <CardBody className="flex flex-col gap-4">
          {state.error && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-lg bg-loss-soft px-3 py-2.5 text-xs text-loss ring-1 ring-inset ring-loss/25"
            >
              <AlertTriangle className="mt-px size-3.5 shrink-0" />
              {state.error}
            </p>
          )}
          {state.saved && !state.error && (
            <p
              role="status"
              className="flex items-center gap-2 rounded-lg bg-gain-soft px-3 py-2.5 text-xs text-gain ring-1 ring-inset ring-gain/25"
            >
              <Check className="size-3.5" />
              Risk profile saved.
            </p>
          )}

          <Field
            label="Account balance"
            hint="USD"
            name="accountBalance"
            defaultValue={settings.accountBalance}
            step="0.01"
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Risk per trade"
              hint="% of balance"
              name="riskPerTradePercent"
              defaultValue={settings.riskPerTradePercent}
              step="0.05"
            />
            <Field
              label="Daily loss limit"
              hint="% of balance"
              name="dailyLossLimitPercent"
              defaultValue={settings.dailyLossLimitPercent}
              step="0.1"
            />
            <Field
              label="Max total open risk"
              hint="% — portfolio heat ceiling"
              name="maxOpenRiskPercent"
              defaultValue={settings.maxOpenRiskPercent}
              step="0.1"
            />
            <Field
              label="Max single position"
              hint="% of balance"
              name="maxPositionPercent"
              defaultValue={settings.maxPositionPercent}
              step="1"
            />
          </div>
        </CardBody>

        <CardFooter>
          <p className="text-xs text-ink-faint">
            Limits are yours to set — nothing here blocks a trade.
          </p>
          <SaveButton />
        </CardFooter>
      </Card>
    </form>
  );
}

function SaveButton() {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" variant="primary" size="sm" disabled={pending} className="ml-auto">
      {pending ? <Loader2 className="animate-spin" /> : <Check />}
      {pending ? "Saving…" : "Save"}
    </Button>
  );
}

function Field({
  label,
  hint,
  name,
  defaultValue,
  step,
}: {
  label: string;
  hint: string;
  name: string;
  defaultValue: number;
  step: string;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-ink-muted">
        {label}
        <span className="ml-1.5 text-ink-faint">{hint}</span>
      </span>
      <input
        name={name}
        type="number"
        inputMode="decimal"
        step={step}
        min="0"
        defaultValue={defaultValue}
        className="w-full rounded-lg bg-canvas px-3 py-2 font-mono text-sm tabular ring-1 ring-border-subtle transition-colors hover:ring-border-strong focus:outline-none focus:ring-2 focus:ring-gain"
      />
    </label>
  );
}
