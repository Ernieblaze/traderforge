"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { AlertTriangle, Banknote, Check, Loader2 } from "lucide-react";
import {
  requestWithdrawal,
  withdrawalMinimum,
  type PartnerActionState,
} from "@/lib/referrals/actions";
import type { PartnerBalance } from "@/lib/referrals/types";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/format";

/**
 * Withdrawal request.
 *
 * Disabled entirely until the balance clears the minimum, with the reason
 * stated — a form you can submit but that always fails is worse than one that
 * tells you why it's not ready.
 */
export function WithdrawalForm({ balance }: { balance: PartnerBalance }) {
  const [state, formAction] = useActionState<PartnerActionState, FormData>(
    requestWithdrawal,
    { error: null, message: null },
  );

  return (
    <form action={formAction} className="flex flex-col gap-3">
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

      {balance.reservedUsd > 0 && (
        <p className="rounded-lg bg-info/10 px-3 py-2 text-[11px] text-info ring-1 ring-inset ring-info/25">
          {formatCurrency(balance.reservedUsd)} is locked in a withdrawal
          that&apos;s already in progress.
        </p>
      )}

      <div className="flex items-end gap-2">
        <label className="flex flex-1 flex-col gap-1.5">
          <span className="text-xs font-medium text-ink-muted">
            Amount (USD)
            <span className="ml-1.5 text-ink-faint">
              min {formatCurrency(withdrawalMinimum)}
            </span>
          </span>
          <input
            name="amountUsd"
            type="number"
            inputMode="decimal"
            step="0.01"
            min={withdrawalMinimum}
            max={balance.availableUsd}
            defaultValue={
              balance.canWithdraw ? balance.availableUsd.toFixed(2) : ""
            }
            disabled={!balance.canWithdraw}
            placeholder="0.00"
            className="w-full rounded-lg bg-canvas px-3 py-2 font-mono text-sm tabular ring-1 ring-border-subtle transition-colors placeholder:font-sans placeholder:text-ink-faint hover:ring-border-strong focus:outline-none focus:ring-2 focus:ring-gain disabled:opacity-50"
          />
        </label>
        <RequestButton disabled={!balance.canWithdraw} />
      </div>

      {!balance.canWithdraw && (
        <p className="text-[11px] text-ink-faint">
          You can request a withdrawal once your available balance reaches{" "}
          {formatCurrency(withdrawalMinimum)}. You have{" "}
          {formatCurrency(balance.availableUsd)}.
        </p>
      )}
    </form>
  );
}

function RequestButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" variant="primary" size="md" disabled={disabled || pending}>
      {pending ? <Loader2 className="animate-spin" /> : <Banknote />}
      Withdraw
    </Button>
  );
}
