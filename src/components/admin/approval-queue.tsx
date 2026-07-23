"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Check, Loader2, Inbox, X } from "lucide-react";
import {
  approveManualPayment,
  rejectManualPayment,
  type ApprovalState,
} from "@/lib/admin/actions";
import { INTERVAL_LABEL, INTERVAL_MONTHS, planPrice } from "@/lib/billing/plans";
import type { ManualRequest } from "@/lib/billing/queries";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/card";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Manual payment review queue.
 *
 * The approval form pre-fills the *claimed* amount and the list duration, but
 * both stay editable — that is the whole feature. A user who wired $240
 * against a $279 annual plan should get a deliberate decision (approve at $240
 * for 313 days, say), not a binary accept/reject.
 *
 * The shortfall is computed live and shown prominently, because the admin
 * doing this at speed is the one most likely to grant a full year for a
 * partial payment by accident.
 */
export function ApprovalQueue({ requests }: { requests: ManualRequest[] }) {
  const pending = requests.filter((r) => r.status === "pending");
  const reviewed = requests.filter((r) => r.status !== "pending");

  if (requests.length === 0) {
    return (
      <EmptyState
        icon={Inbox}
        title="Nothing to review"
        description="Manual USD payment claims land here for verification."
      />
    );
  }

  return (
    <div className="flex flex-col">
      <ul className="divide-y divide-border-subtle">
        <AnimatePresence initial={false}>
          {pending.map((request) => (
            <motion.li
              key={request.id}
              layout
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            >
              <RequestRow request={request} />
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      {reviewed.length > 0 && (
        <div className="border-t border-border-subtle">
          <p className="px-5 pb-1 pt-3 text-[11px] font-medium uppercase tracking-[0.12em] text-ink-faint">
            Reviewed
          </p>
          <ul className="divide-y divide-border-subtle">
            {reviewed.map((request) => (
              <li
                key={request.id}
                className="flex flex-wrap items-center gap-2 px-5 py-2.5 text-xs"
              >
                <Badge tone={request.status === "approved" ? "gain" : "loss"}>
                  {request.status}
                </Badge>
                <span className="text-ink-muted">
                  {request.userEmail ?? request.userId?.slice(0, 8)}
                </span>
                <span className="font-mono text-ink-faint tabular">
                  claimed {formatCurrency(request.claimedAmountUsd)}
                  {request.approvedAmountUsd !== null &&
                    ` → ${formatCurrency(request.approvedAmountUsd)} / ${request.grantedDays}d`}
                </span>
                {request.adminNote && (
                  <span className="w-full text-[11px] italic text-ink-faint">
                    {request.adminNote}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function RequestRow({ request }: { request: ManualRequest }) {
  const listPrice = planPrice(request.planCode, request.interval) ?? 0;
  const listDays = INTERVAL_MONTHS[request.interval] * 30;

  const [amount, setAmount] = useState(String(request.claimedAmountUsd));
  // Pre-compute the proportional term for a partial payment — the number the
  // admin most often wants but would otherwise work out on a calculator.
  const proportionalDays =
    listPrice > 0
      ? Math.max(1, Math.round((Number(amount) / listPrice) * listDays))
      : listDays;
  const [days, setDays] = useState(String(listDays));

  const [state, formAction] = useActionState<ApprovalState, FormData>(
    approveManualPayment,
    { error: null, message: null },
  );

  const shortfall = listPrice - Number(amount);

  return (
    <div className="px-5 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium">
          {request.userEmail ?? request.userId?.slice(0, 8)}
        </span>
        <Badge tone="warn">pending</Badge>
        <span className="ml-auto font-mono text-xs text-ink-faint tabular">
          {request.createdAt.slice(0, 10)}
        </span>
      </div>

      <p className="mt-1 text-xs text-ink-muted">
        Wants <span className="capitalize">{request.planCode}</span> ·{" "}
        {INTERVAL_LABEL[request.interval]} (list{" "}
        {formatCurrency(listPrice)}) · claims they sent{" "}
        <span className="font-mono">
          {formatCurrency(request.claimedAmountUsd)}
        </span>
        {request.claimedReference && (
          <>
            {" "}
            · ref <span className="font-mono">{request.claimedReference}</span>
          </>
        )}
      </p>

      {request.note && (
        <p className="mt-1.5 rounded-lg bg-elevated/60 px-3 py-2 text-xs italic text-ink-muted">
          “{request.note}”
        </p>
      )}

      {state.error && (
        <p
          role="alert"
          className="mt-2 flex items-start gap-2 rounded-lg bg-loss-soft px-3 py-2 text-xs text-loss ring-1 ring-inset ring-loss/25"
        >
          <AlertTriangle className="mt-px size-3.5 shrink-0" />
          {state.error}
        </p>
      )}
      {state.message && (
        <p
          role="status"
          className="mt-2 rounded-lg bg-gain-soft px-3 py-2 text-xs text-gain ring-1 ring-inset ring-gain/25"
        >
          {state.message}
        </p>
      )}

      <form action={formAction} className="mt-3 flex flex-wrap items-end gap-2">
        <input type="hidden" name="requestId" value={request.id} />

        <label className="flex flex-col gap-1">
          <span className="text-[11px] text-ink-faint">Approve at (USD)</span>
          <input
            name="approvedAmountUsd"
            type="number"
            step="0.01"
            min="0"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className={cn(inputClass, "w-28")}
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[11px] text-ink-faint">Grant (days)</span>
          <input
            name="grantedDays"
            type="number"
            min="1"
            max="1095"
            value={days}
            onChange={(e) => setDays(e.target.value)}
            className={cn(inputClass, "w-24")}
          />
        </label>

        <label className="flex min-w-40 flex-1 flex-col gap-1">
          <span className="text-[11px] text-ink-faint">Note (audited)</span>
          <input
            name="adminNote"
            placeholder="Verified wire 8842 on 21 Jul"
            className={inputClass}
          />
        </label>

        <div className="flex items-center gap-1.5">
          <ApproveButton />
          <Button
            type="submit"
            formAction={rejectManualPayment}
            size="icon"
            variant="ghost"
            aria-label="Reject request"
            className="text-ink-faint hover:text-loss"
          >
            <X />
          </Button>
        </div>
      </form>

      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
        {Math.abs(shortfall) > 0.005 && (
          <span className={shortfall > 0 ? "text-warn" : "text-gain"}>
            {shortfall > 0
              ? `${formatCurrency(shortfall)} under list price`
              : `${formatCurrency(-shortfall)} over list price`}
          </span>
        )}
        {shortfall > 0.005 && Number(days) !== proportionalDays && (
          <button
            type="button"
            onClick={() => setDays(String(proportionalDays))}
            className="rounded px-1.5 py-0.5 text-info underline-offset-2 hover:underline"
          >
            Use proportional term ({proportionalDays} days)
          </button>
        )}
        <span className="text-ink-faint">
          List term is {listDays} days.
        </span>
      </div>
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

const inputClass =
  "w-full rounded-lg bg-canvas px-2.5 py-1.5 font-mono text-xs tabular ring-1 ring-border-subtle transition-colors placeholder:font-sans placeholder:text-ink-faint hover:ring-border-strong focus:outline-none focus:ring-2 focus:ring-gain";
