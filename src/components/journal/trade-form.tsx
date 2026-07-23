"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { AlertTriangle, Loader2, Save } from "lucide-react";
import { createTrade, type TradeFormState } from "@/lib/journal/actions";
import { EMOTIONS } from "@/lib/journal/types";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardBody, CardFooter } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/**
 * Trade entry form.
 *
 * A plain `<form action={...}>` bound to a Server Action, so it submits and
 * validates without JavaScript; `useActionState` only adds the inline error
 * and pending state on top.
 *
 * Setup and emotion are first-class fields rather than buried in notes — they
 * are the two columns the insight engine groups by, and a free-text note can't
 * be grouped.
 */
export function TradeForm() {
  const [state, formAction] = useActionState<TradeFormState, FormData>(
    createTrade,
    { error: null },
  );

  return (
    <form action={formAction}>
      <Card>
        <CardHeader
          title="Log a trade"
          hint="Setup and feeling are what make the analysis useful"
        />

        <CardBody className="flex flex-col gap-5">
          {state.error && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-lg bg-loss-soft px-3 py-2.5 text-xs text-loss ring-1 ring-inset ring-loss/25"
            >
              <AlertTriangle className="mt-px size-3.5 shrink-0" />
              {state.error}
            </p>
          )}

          <Fieldset legend="Position">
            <Field label="Symbol" required>
              <input
                name="symbol"
                required
                placeholder="NVDA"
                autoComplete="off"
                className={inputClass}
              />
            </Field>
            <Field label="Direction">
              <select name="side" defaultValue="long" className={inputClass}>
                <option value="long">Long</option>
                <option value="short">Short</option>
              </select>
            </Field>
            <Field label="Quantity" required>
              <input
                name="quantity"
                type="number"
                step="any"
                min="0"
                required
                className={inputClass}
              />
            </Field>
            <Field label="Fees">
              <input
                name="fees"
                type="number"
                step="any"
                defaultValue="0"
                className={inputClass}
              />
            </Field>
          </Fieldset>

          <Fieldset legend="Prices">
            <Field label="Entry" required>
              <input
                name="entryPrice"
                type="number"
                step="any"
                min="0"
                required
                className={inputClass}
              />
            </Field>
            <Field label="Exit" hint="Leave blank if still open">
              <input
                name="exitPrice"
                type="number"
                step="any"
                min="0"
                className={inputClass}
              />
            </Field>
            <Field label="Stop loss" hint="Required for R analysis">
              <input
                name="stopLoss"
                type="number"
                step="any"
                min="0"
                className={inputClass}
              />
            </Field>
            <Field label="Take profit">
              <input
                name="takeProfit"
                type="number"
                step="any"
                min="0"
                className={inputClass}
              />
            </Field>
          </Fieldset>

          <Fieldset legend="Timing">
            <Field label="Entered at" required>
              <input
                name="entryAt"
                type="datetime-local"
                required
                className={inputClass}
              />
            </Field>
            <Field label="Exited at" hint="Pair with exit price">
              <input
                name="exitAt"
                type="datetime-local"
                className={inputClass}
              />
            </Field>
          </Fieldset>

          <Fieldset legend="Context" columns={1}>
            <Field
              label="Setup"
              hint="Group name — reuse it exactly so results aggregate"
            >
              <input
                name="setup"
                placeholder="fvg-retest"
                list="setup-suggestions"
                autoComplete="off"
                className={inputClass}
              />
              <datalist id="setup-suggestions">
                <option value="fvg-retest" />
                <option value="order-block" />
                <option value="breakout" />
                <option value="mean-reversion" />
                <option value="trend-continuation" />
              </datalist>
            </Field>

            <Field label="How did you feel entering?">
              <div className="flex flex-wrap gap-1.5">
                {EMOTIONS.map((emotion) => (
                  <label
                    key={emotion}
                    className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink-muted ring-1 ring-border-subtle transition-colors hover:text-ink has-[:checked]:bg-gain-soft has-[:checked]:text-gain has-[:checked]:ring-gain/30"
                  >
                    <input
                      type="radio"
                      name="emotion"
                      value={emotion}
                      className="sr-only"
                    />
                    {emotion}
                  </label>
                ))}
              </div>
            </Field>

            <Field label="Notes">
              <textarea
                name="notes"
                rows={3}
                placeholder="What was the thesis? What would you do differently?"
                className={cn(inputClass, "resize-y")}
              />
            </Field>
          </Fieldset>
        </CardBody>

        <CardFooter>
          <p className="text-xs text-ink-faint">
            Stops turn dollars into R — the only comparable unit.
          </p>
          <SubmitButton />
        </CardFooter>
      </Card>
    </form>
  );
}

/** Separate component so `useFormStatus` can see the enclosing form. */
function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" variant="primary" disabled={pending} className="ml-auto">
      {pending ? <Loader2 className="animate-spin" /> : <Save />}
      {pending ? "Saving…" : "Save trade"}
    </Button>
  );
}

const inputClass =
  "w-full rounded-lg bg-canvas px-3 py-2 text-sm text-ink ring-1 ring-border-subtle transition-colors placeholder:text-ink-faint hover:ring-border-strong focus:outline-none focus:ring-2 focus:ring-gain";

function Fieldset({
  legend,
  columns = 2,
  children,
}: {
  legend: string;
  columns?: 1 | 2;
  children: React.ReactNode;
}) {
  return (
    <fieldset>
      <legend className="mb-2.5 text-[11px] font-medium uppercase tracking-[0.12em] text-ink-faint">
        {legend}
      </legend>
      <div
        className={cn(
          "grid gap-3",
          columns === 2 ? "sm:grid-cols-2" : "grid-cols-1",
        )}
      >
        {children}
      </div>
    </fieldset>
  );
}

function Field({
  label,
  hint,
  required,
  children,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-ink-muted">
        {label}
        {required && <span className="text-loss"> *</span>}
        {hint && <span className="ml-1.5 text-ink-faint">{hint}</span>}
      </span>
      {children}
    </label>
  );
}
