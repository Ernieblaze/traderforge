"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { AlertTriangle, Banknote, Check, Loader2, Send } from "lucide-react";
import {
  INTERVAL_LABEL,
  PLANS,
  type BillingInterval,
} from "@/lib/billing/plans";
import {
  submitManualPayment,
  type ManualRequestState,
} from "@/lib/billing/actions";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardBody, CardFooter } from "@/components/ui/card";

const INTERVALS: BillingInterval[] = ["monthly", "biannual", "annual"];
const PAID_PLANS = PLANS.filter((p) => p.code !== "starter");

/**
 * Manual USD payment claim.
 *
 * Submitting grants nothing — it opens a request an admin verifies against the
 * actual bank/crypto transfer. The copy says so explicitly, because a form
 * that looks like a checkout but isn't is how support tickets get made.
 *
 * The claimed amount is free-form rather than locked to the plan price: partial
 * payments are a first-class outcome here, and forcing the list price would
 * just mean users type the wrong number to get past validation.
 */
export function ManualPaymentForm() {
  const [state, formAction] = useActionState<ManualRequestState, FormData>(
    submitManualPayment,
    { error: null, submitted: false },
  );

  return (
    <form action={formAction}>
      <Card>
        <CardHeader
          title="Paid by USD transfer?"
          icon={Banknote}
          hint="Bank wire, USDT — reviewed by an admin"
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
          {state.submitted && !state.error && (
            <p
              role="status"
              className="flex items-start gap-2 rounded-lg bg-gain-soft px-3 py-2.5 text-xs text-gain ring-1 ring-inset ring-gain/25"
            >
              <Check className="mt-px size-3.5 shrink-0" />
              Request submitted. An admin will verify the transfer and activate
              your plan — you&apos;ll see it in the history below.
            </p>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Plan">
              <select name="planCode" defaultValue="pro" className={inputClass}>
                {PAID_PLANS.map((plan) => (
                  <option key={plan.code} value={plan.code}>
                    {plan.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Billing period">
              <select
                name="interval"
                defaultValue="annual"
                className={inputClass}
              >
                {INTERVALS.map((interval) => (
                  <option key={interval} value={interval}>
                    {INTERVAL_LABEL[interval]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Amount sent" hint="USD">
              <input
                name="claimedAmountUsd"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                required
                placeholder="279.00"
                className={inputClass}
              />
            </Field>
            <Field label="Reference" hint="wire ref or tx hash">
              <input
                name="claimedReference"
                autoComplete="off"
                placeholder="WIRE-8842"
                className={inputClass}
              />
            </Field>
          </div>

          <Field label="Anything we should know?">
            <textarea
              name="note"
              rows={2}
              placeholder="Sent $240 instead of $279 — agreed with support."
              className={`${inputClass} resize-y`}
            />
          </Field>

          <p className="rounded-lg bg-info/10 px-3 py-2.5 text-[11px] leading-relaxed text-info ring-1 ring-inset ring-info/25">
            Admins can approve a different amount and duration than the list
            plan — a partial payment gets a proportional term rather than a
            rejection. Whatever is decided is recorded against your account.
          </p>
        </CardBody>

        <CardFooter>
          <p className="text-xs text-ink-faint">
            Nothing is charged here.
          </p>
          <SubmitButton />
        </CardFooter>
      </Card>
    </form>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" variant="secondary" size="sm" disabled={pending} className="ml-auto">
      {pending ? <Loader2 className="animate-spin" /> : <Send />}
      {pending ? "Submitting…" : "Submit for review"}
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
