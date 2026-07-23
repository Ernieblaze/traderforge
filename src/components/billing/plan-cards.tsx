"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { motion } from "framer-motion";
import { AlertTriangle, Check, Loader2, Sparkles } from "lucide-react";
import {
  INTERVAL_LABEL,
  PLANS,
  intervalSavingPercent,
  type BillingInterval,
  type Plan,
} from "@/lib/billing/plans";
import { startPaystackCheckout, type CheckoutState } from "@/lib/billing/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const INTERVALS: BillingInterval[] = ["monthly", "biannual", "annual"];

/**
 * Plan selection + Paystack checkout.
 *
 * The interval toggle is client state (it only re-renders prices), but the
 * price the user is charged is looked up server-side in the action from the
 * same catalog — nothing about the amount travels through the form.
 */
export function PlanCards({
  currentPlan,
  paystackAvailable,
}: {
  currentPlan: string | null;
  paystackAvailable: boolean;
}) {
  const [interval, setInterval] = useState<BillingInterval>("annual");
  const [state, formAction] = useActionState<CheckoutState, FormData>(
    startPaystackCheckout,
    { error: null },
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-0.5 rounded-lg bg-elevated p-0.5">
          {INTERVALS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setInterval(option)}
              aria-pressed={interval === option}
              className={cn(
                "relative rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                interval === option
                  ? "text-ink"
                  : "text-ink-faint hover:text-ink-muted",
              )}
            >
              {interval === option && (
                <motion.span
                  layoutId="interval-pill"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  className="absolute inset-0 -z-10 rounded-md bg-canvas shadow-sm"
                />
              )}
              {INTERVAL_LABEL[option]}
            </button>
          ))}
        </div>

        {interval !== "monthly" && (
          <Badge tone="gold">
            <Sparkles />
            Save {intervalSavingPercent(PLANS[1], interval)}%
          </Badge>
        )}
      </div>

      {state.error && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-lg bg-loss-soft px-3 py-2.5 text-xs text-loss ring-1 ring-inset ring-loss/25"
        >
          <AlertTriangle className="mt-px size-3.5 shrink-0" />
          {state.error}
        </p>
      )}

      <div className="grid gap-3 lg:grid-cols-3">
        {PLANS.map((plan) => (
          <PlanCard
            key={plan.code}
            plan={plan}
            interval={interval}
            isCurrent={currentPlan === plan.code}
            paystackAvailable={paystackAvailable}
            formAction={formAction}
          />
        ))}
      </div>
    </div>
  );
}

function PlanCard({
  plan,
  interval,
  isCurrent,
  paystackAvailable,
  formAction,
}: {
  plan: Plan;
  interval: BillingInterval;
  isCurrent: boolean;
  paystackAvailable: boolean;
  formAction: (formData: FormData) => void;
}) {
  const price = plan.prices[interval];
  const isFree = price === 0;

  return (
    <div
      className={cn(
        "panel panel-interactive relative flex flex-col rounded-xl p-5",
        plan.highlighted && "ring-1 ring-gold/30",
      )}
    >
      {plan.highlighted && (
        <span className="absolute -top-2.5 left-5 rounded-full bg-gold px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-canvas">
          Most popular
        </span>
      )}

      <div className="flex items-center gap-2">
        <h3 className="text-sm font-semibold">{plan.name}</h3>
        {isCurrent && <Badge tone="gain">Current</Badge>}
      </div>
      <p className="mt-1 text-xs text-ink-muted">{plan.tagline}</p>

      <p className="mt-4 font-mono text-2xl font-semibold tabular">
        {price === null ? "—" : isFree ? "Free" : `$${price}`}
        {!isFree && price !== null && (
          <span className="ml-1 text-xs font-normal text-ink-faint">
            / {INTERVAL_LABEL[interval].toLowerCase()}
          </span>
        )}
      </p>

      <ul className="mt-4 flex flex-1 flex-col gap-2">
        {plan.features.map((feature) => (
          <li key={feature} className="flex items-start gap-2 text-xs">
            <Check className="mt-0.5 size-3.5 shrink-0 text-gain" />
            <span className="text-ink-muted">{feature}</span>
          </li>
        ))}
      </ul>

      <div className="mt-5">
        {isFree ? (
          <Button variant="secondary" size="md" disabled className="w-full">
            Included
          </Button>
        ) : (
          <form action={formAction}>
            <input type="hidden" name="planCode" value={plan.code} />
            <input type="hidden" name="interval" value={interval} />
            <CheckoutButton
              highlighted={plan.highlighted}
              disabled={!paystackAvailable || isCurrent}
              label={isCurrent ? "Current plan" : `Upgrade to ${plan.name}`}
            />
          </form>
        )}
      </div>

      {!paystackAvailable && !isFree && (
        <p className="mt-2 text-center text-[11px] text-ink-faint">
          Card checkout unavailable — use the USD transfer form below.
        </p>
      )}
    </div>
  );
}

function CheckoutButton({
  highlighted,
  disabled,
  label,
}: {
  highlighted?: boolean;
  disabled: boolean;
  label: string;
}) {
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      variant={highlighted ? "gold" : "primary"}
      size="md"
      disabled={disabled || pending}
      className="w-full"
    >
      {pending && <Loader2 className="animate-spin" />}
      {pending ? "Opening checkout…" : label}
    </Button>
  );
}
