"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Check, Sparkles } from "lucide-react";
import {
  INTERVAL_LABEL,
  PLANS,
  intervalSavingPercent,
  type BillingInterval,
  type Plan,
} from "@/lib/billing/plans";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Marketing pricing.
 *
 * Reads the same `PLANS` catalog the billing page and Paystack checkout use —
 * so the price a visitor sees on the landing page is, by construction, the
 * price they'll be charged. There's no second copy to drift.
 *
 * Every CTA points at sign-up rather than checkout: a logged-out visitor can't
 * pay yet, and pretending otherwise would dead-end them. They pick a plan for
 * real once inside.
 */
export function Pricing({ isAuthed }: { isAuthed: boolean }) {
  const [interval, setInterval] = useState<BillingInterval>("annual");
  const intervals: BillingInterval[] = ["monthly", "biannual", "annual"];
  const ctaHref = isAuthed ? "/billing" : "/login";

  return (
    <section id="pricing" className="scroll-mt-20 py-20">
      <div className="mx-auto max-w-6xl px-5">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gain">
            Pricing
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            Start free. Upgrade when it pays for itself.
          </h2>
          <p className="mt-4 text-base text-ink-muted">
            One good trade you didn&apos;t fumble covers a year of Pro.
          </p>
        </div>

        {/* Interval toggle — the sliding pill matches the app's billing page. */}
        <div className="mt-8 flex items-center justify-center gap-3">
          <div className="flex items-center gap-0.5 rounded-lg bg-elevated p-0.5">
            {intervals.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setInterval(option)}
                aria-pressed={interval === option}
                className={cn(
                  "relative rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors",
                  interval === option
                    ? "text-ink"
                    : "text-ink-faint hover:text-ink-muted",
                )}
              >
                {interval === option && (
                  <motion.span
                    layoutId="marketing-interval"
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

        <div className="mx-auto mt-10 grid max-w-5xl gap-4 lg:grid-cols-3">
          {PLANS.map((plan) => (
            <PriceCard
              key={plan.code}
              plan={plan}
              interval={interval}
              ctaHref={ctaHref}
            />
          ))}
        </div>

        <p className="mt-6 text-center text-xs text-ink-faint">
          Prices in USD. Pay by card (Paystack) or USD transfer. Cancel anytime.
        </p>
      </div>
    </section>
  );
}

function PriceCard({
  plan,
  interval,
  ctaHref,
}: {
  plan: Plan;
  interval: BillingInterval;
  ctaHref: string;
}) {
  const price = plan.prices[interval];
  const isFree = price === 0;

  return (
    <div
      className={cn(
        "panel relative flex flex-col rounded-2xl p-6",
        plan.highlighted
          ? "ring-2 ring-gold/40"
          : "ring-1 ring-border-subtle",
      )}
    >
      {/* Breathing glow marks the popular plan without shouting. */}
      {plan.highlighted && (
        <div
          aria-hidden
          className="animate-glow pointer-events-none absolute -inset-px -z-10 rounded-2xl bg-gold/20 blur-xl"
        />
      )}
      {plan.highlighted && (
        <span className="absolute -top-3 left-6 rounded-full bg-gold px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-canvas">
          Most popular
        </span>
      )}

      <h3 className="text-sm font-semibold">{plan.name}</h3>
      <p className="mt-1 text-xs text-ink-muted">{plan.tagline}</p>

      <p className="mt-5 font-mono text-3xl font-semibold tracking-tight tabular">
        {price === null ? "—" : isFree ? "Free" : `$${price}`}
        {!isFree && price !== null && (
          <span className="ml-1 text-xs font-normal text-ink-faint">
            /{INTERVAL_LABEL[interval].toLowerCase()}
          </span>
        )}
      </p>

      <Button
        asChild
        variant={plan.highlighted ? "gold" : isFree ? "secondary" : "primary"}
        size="md"
        className="mt-5 w-full"
      >
        <Link href={ctaHref}>{isFree ? "Start free" : `Get ${plan.name}`}</Link>
      </Button>

      <ul className="mt-6 flex flex-1 flex-col gap-2.5">
        {plan.features.map((feature) => (
          <li key={feature} className="flex items-start gap-2 text-sm">
            <Check className="mt-0.5 size-4 shrink-0 text-gain" />
            <span className="text-ink-muted">{feature}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
