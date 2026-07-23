"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Banknote,
  Check,
  Coins,
  Loader2,
  Users,
  X,
} from "lucide-react";
import {
  approvePartner,
  markWithdrawalPaid,
  rejectWithdrawal,
  setPartnerStatus,
  type ReviewState,
} from "@/lib/referrals/admin-actions";
import type { AdminPartnerRow, AdminWithdrawalRow } from "@/lib/referrals/admin-queries";
import { DEFAULT_COMMISSION_RATE } from "@/lib/referrals/types";
import { Card, CardHeader, EmptyState } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Admin referral console: pending partner applications and pending payouts.
 *
 * Mirrors the manual-payment approval queue in look and behavior, so an admin
 * has one consistent review pattern across every money decision in the app.
 */
export function ReferralAdmin({
  partners,
  withdrawals,
}: {
  partners: AdminPartnerRow[];
  withdrawals: AdminWithdrawalRow[];
}) {
  const pendingPartners = partners.filter((p) => p.status === "pending");
  const activePartners = partners.filter((p) => p.status === "approved");
  const pendingWithdrawals = withdrawals.filter((w) => w.status === "pending");

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader
          title="Partner applications"
          icon={Users}
          hint={`${pendingPartners.length} pending · ${activePartners.length} active`}
        />
        {pendingPartners.length === 0 && activePartners.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No partners yet"
            description="Applications to the referral program land here for review."
          />
        ) : (
          <div>
            <ul className="divide-y divide-border-subtle">
              <AnimatePresence initial={false}>
                {pendingPartners.map((partner) => (
                  <motion.li
                    key={partner.id}
                    layout
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <PartnerRow partner={partner} />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>

            {activePartners.length > 0 && (
              <div className="border-t border-border-subtle">
                <p className="px-5 pb-1 pt-3 text-[11px] font-medium uppercase tracking-[0.12em] text-ink-faint">
                  Active partners
                </p>
                <ul className="divide-y divide-border-subtle">
                  {activePartners.map((partner) => (
                    <li
                      key={partner.id}
                      className="flex flex-wrap items-center gap-2 px-5 py-2.5 text-xs"
                    >
                      <span className="font-mono font-medium">
                        {partner.code}
                      </span>
                      <span className="text-ink-muted">{partner.email}</span>
                      <span className="text-ink-faint">
                        {partner.referralCount} referrals ·{" "}
                        {(partner.commissionRate * 100).toFixed(0)}%
                      </span>
                      <span className="ml-auto font-mono text-ink-muted tabular">
                        {formatCurrency(partner.lifetimeEarnedUsd)} earned ·{" "}
                        {formatCurrency(partner.availableUsd)} available
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Card>

      <Card>
        <CardHeader
          title="Withdrawal requests"
          icon={Banknote}
          hint={`${pendingWithdrawals.length} awaiting payout`}
        />
        {withdrawals.length === 0 ? (
          <EmptyState
            icon={Coins}
            title="No withdrawal requests"
            description="Partner payout requests appear here."
          />
        ) : (
          <ul className="divide-y divide-border-subtle">
            <AnimatePresence initial={false}>
              {pendingWithdrawals.map((withdrawal) => (
                <motion.li
                  key={withdrawal.id}
                  layout
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                >
                  <WithdrawalRow withdrawal={withdrawal} />
                </motion.li>
              ))}
            </AnimatePresence>

            {withdrawals
              .filter((w) => w.status !== "pending")
              .map((w) => (
                <li
                  key={w.id}
                  className="flex flex-wrap items-center gap-2 px-5 py-2.5 text-xs"
                >
                  <Badge tone={w.status === "paid" ? "gain" : "loss"}>
                    {w.status}
                  </Badge>
                  <span className="font-mono text-ink-muted tabular">
                    {formatCurrency(w.amountUsd)}
                  </span>
                  <span className="text-ink-faint">
                    {w.partnerCode ?? w.partnerEmail}
                  </span>
                  {w.payoutReference && (
                    <span className="ml-auto font-mono text-[11px] text-ink-faint">
                      ref {w.payoutReference}
                    </span>
                  )}
                </li>
              ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function PartnerRow({ partner }: { partner: AdminPartnerRow }) {
  const [state, formAction] = useActionState<ReviewState, FormData>(
    approvePartner,
    { error: null, message: null },
  );

  return (
    <div className="px-5 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-sm font-medium">{partner.code}</span>
        <span className="text-sm text-ink-muted">{partner.email}</span>
        <Badge tone="warn" className="ml-auto">
          pending
        </Badge>
      </div>

      {state.error && (
        <p className="mt-2 flex items-start gap-2 rounded-lg bg-loss-soft px-3 py-2 text-xs text-loss ring-1 ring-inset ring-loss/25">
          <AlertTriangle className="mt-px size-3.5 shrink-0" />
          {state.error}
        </p>
      )}
      {state.message && (
        <p className="mt-2 rounded-lg bg-gain-soft px-3 py-2 text-xs text-gain ring-1 ring-inset ring-gain/25">
          {state.message}
        </p>
      )}

      <form action={formAction} className="mt-3 flex flex-wrap items-end gap-2">
        <input type="hidden" name="partnerId" value={partner.id} />
        <label className="flex flex-col gap-1">
          <span className="text-[11px] text-ink-faint">Commission %</span>
          <input
            name="commissionPercent"
            type="number"
            step="0.5"
            min="0"
            max="100"
            defaultValue={Math.round(DEFAULT_COMMISSION_RATE * 100)}
            className={cn(inputClass, "w-24")}
          />
        </label>
        <label className="flex min-w-40 flex-1 flex-col gap-1">
          <span className="text-[11px] text-ink-faint">Note (audited)</span>
          <input
            name="adminNote"
            placeholder="Approved — runs a 12k trading YouTube channel"
            className={inputClass}
          />
        </label>
        <div className="flex items-center gap-1.5">
          <ApproveButton />
          <Button
            type="submit"
            formAction={setPartnerStatus}
            name="status"
            value="rejected"
            size="icon"
            variant="ghost"
            aria-label="Reject application"
            className="text-ink-faint hover:text-loss"
          >
            <X />
          </Button>
        </div>
      </form>
    </div>
  );
}

function WithdrawalRow({ withdrawal }: { withdrawal: AdminWithdrawalRow }) {
  const [state, formAction] = useActionState<ReviewState, FormData>(
    markWithdrawalPaid,
    { error: null, message: null },
  );
  const [showPayout, setShowPayout] = useState(false);

  return (
    <div className="px-5 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-sm font-semibold tabular">
          {formatCurrency(withdrawal.amountUsd)}
        </span>
        <span className="text-sm text-ink-muted">
          {withdrawal.partnerCode ?? withdrawal.partnerEmail}
        </span>
        <Badge tone="warn" className="ml-auto">
          pending
        </Badge>
      </div>

      <p className="mt-1 text-xs text-ink-muted">
        Pay to:{" "}
        {withdrawal.payoutMethod ? (
          <button
            type="button"
            onClick={() => setShowPayout((v) => !v)}
            className="font-mono text-ink underline-offset-2 hover:underline"
          >
            {showPayout ? withdrawal.payoutMethod : "reveal payout details"}
          </button>
        ) : (
          <span className="text-loss">no payout method on file</span>
        )}
      </p>

      {state.error && (
        <p className="mt-2 flex items-start gap-2 rounded-lg bg-loss-soft px-3 py-2 text-xs text-loss ring-1 ring-inset ring-loss/25">
          <AlertTriangle className="mt-px size-3.5 shrink-0" />
          {state.error}
        </p>
      )}
      {state.message && (
        <p className="mt-2 rounded-lg bg-gain-soft px-3 py-2 text-xs text-gain ring-1 ring-inset ring-gain/25">
          {state.message}
        </p>
      )}

      <form action={formAction} className="mt-3 flex flex-wrap items-end gap-2">
        <input type="hidden" name="withdrawalId" value={withdrawal.id} />
        <label className="flex min-w-44 flex-1 flex-col gap-1">
          <span className="text-[11px] text-ink-faint">
            Payout reference (required)
          </span>
          <input
            name="payoutReference"
            placeholder="USDT tx hash / bank ref"
            className={inputClass}
          />
        </label>
        <label className="flex min-w-32 flex-1 flex-col gap-1">
          <span className="text-[11px] text-ink-faint">Note</span>
          <input name="adminNote" placeholder="Paid 24 Jul" className={inputClass} />
        </label>
        <div className="flex items-center gap-1.5">
          <PaidButton />
          <Button
            type="submit"
            formAction={rejectWithdrawal}
            size="icon"
            variant="ghost"
            aria-label="Reject withdrawal"
            className="text-ink-faint hover:text-loss"
          >
            <X />
          </Button>
        </div>
      </form>
    </div>
  );
}

function ApproveButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" size="sm" disabled={pending}>
      {pending ? <Loader2 className="animate-spin" /> : <Check />}
      Approve
    </Button>
  );
}

function PaidButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" size="sm" disabled={pending}>
      {pending ? <Loader2 className="animate-spin" /> : <Banknote />}
      Mark paid
    </Button>
  );
}

const inputClass =
  "w-full rounded-lg bg-canvas px-2.5 py-1.5 text-xs ring-1 ring-border-subtle transition-colors placeholder:text-ink-faint hover:ring-border-strong focus:outline-none focus:ring-2 focus:ring-gain";
