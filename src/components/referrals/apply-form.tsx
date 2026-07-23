"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { AlertTriangle, Check, Loader2, Sparkles } from "lucide-react";
import {
  applyForReferralPartner,
  type PartnerActionState,
} from "@/lib/referrals/actions";
import { DEFAULT_COMMISSION_RATE } from "@/lib/referrals/types";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardBody, CardFooter } from "@/components/ui/card";

/**
 * Program pitch + application form, shown to users who aren't partners yet.
 *
 * Deliberately states the default rate as a range-anchoring number, not a
 * promise — the admin sets the real rate at approval, and the copy says so, so
 * nobody feels shortchanged if their approved rate differs.
 */
export function ApplyForm() {
  const [state, formAction] = useActionState<PartnerActionState, FormData>(
    applyForReferralPartner,
    { error: null, message: null },
  );

  const defaultPercent = Math.round(DEFAULT_COMMISSION_RATE * 100);

  return (
    <form action={formAction}>
      <Card>
        <CardHeader
          title="Become a referral partner"
          icon={Sparkles}
          hint={`Earn ${defaultPercent}% of what the people you refer pay`}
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
          {state.message && (
            <p
              role="status"
              className="flex items-start gap-2 rounded-lg bg-gain-soft px-3 py-2.5 text-xs text-gain ring-1 ring-inset ring-gain/25"
            >
              <Check className="mt-px size-3.5 shrink-0" />
              {state.message}
            </p>
          )}

          <ul className="flex flex-col gap-2 text-sm text-ink-muted">
            {[
              `Earn ${defaultPercent}% of every payment your referrals make — including renewals, not just their first month.`,
              "Get a unique link and code to share anywhere.",
              `Withdraw once your balance clears the minimum. An admin reviews and pays out.`,
            ].map((line) => (
              <li key={line} className="flex items-start gap-2">
                <Check className="mt-0.5 size-3.5 shrink-0 text-gain" />
                {line}
              </li>
            ))}
          </ul>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-ink-muted">
              How will you promote TraderForge?
              <span className="ml-1.5 text-ink-faint">optional</span>
            </span>
            <textarea
              name="applicationNote"
              rows={3}
              placeholder="YouTube channel, trading community, newsletter…"
              className={`${inputClass} resize-y`}
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-ink-muted">
              Payout details
              <span className="ml-1.5 text-ink-faint">
                bank or crypto — you can add this later
              </span>
            </span>
            <input
              name="payoutMethod"
              autoComplete="off"
              placeholder="USDT (TRC20): T…"
              className={inputClass}
            />
          </label>

          <p className="rounded-lg bg-info/10 px-3 py-2.5 text-[11px] leading-relaxed text-info ring-1 ring-inset ring-info/25">
            Applications are reviewed by an admin. Your exact commission rate is
            confirmed on approval and may differ from the {defaultPercent}%
            default for high-volume partners.
          </p>
        </CardBody>

        <CardFooter>
          <p className="text-xs text-ink-faint">Free to join.</p>
          <SubmitButton />
        </CardFooter>
      </Card>
    </form>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" variant="primary" size="sm" disabled={pending} className="ml-auto">
      {pending ? <Loader2 className="animate-spin" /> : <Sparkles />}
      {pending ? "Submitting…" : "Apply to the program"}
    </Button>
  );
}

const inputClass =
  "w-full rounded-lg bg-canvas px-3 py-2 text-sm text-ink ring-1 ring-border-subtle transition-colors placeholder:text-ink-faint hover:ring-border-strong focus:outline-none focus:ring-2 focus:ring-gain";
