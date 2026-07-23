import type { Metadata } from "next";
import { CreditCard, Receipt, ShieldCheck } from "lucide-react";
import { Card, CardHeader, CardBody, EmptyState } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Stagger, StaggerItem } from "@/components/ui/motion";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { PlanCards } from "@/components/billing/plan-cards";
import { ManualPaymentForm } from "@/components/billing/manual-payment-form";
import {
  getSubscription,
  isSubscriptionActive,
  listMyManualRequests,
  listPayments,
} from "@/lib/billing/queries";
import { INTERVAL_LABEL, getPlan } from "@/lib/billing/plans";
import { isPaystackConfigured } from "@/lib/billing/paystack";
import { verifyTransaction } from "@/lib/billing/paystack";
import { formatCurrency } from "@/lib/format";

export const metadata: Metadata = { title: "Billing" };

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ reference?: string }>;
}) {
  const { reference } = await searchParams;

  // Paystack returns the browser here after checkout. Verifying inline lets
  // the page confirm immediately rather than showing "pending" until the
  // webhook lands — the webhook is still the source of truth for the grant.
  const justPaid = reference
    ? (await verifyTransaction(reference))?.status === "success"
    : false;

  const [subscription, payments, requests] = await Promise.all([
    getSubscription(),
    listPayments(),
    listMyManualRequests(),
  ]);

  const active = isSubscriptionActive(subscription);
  const plan = subscription ? getPlan(subscription.planCode) : null;

  return (
    <div className="mx-auto w-full max-w-6xl">
      <Stagger className="flex flex-col gap-5">
        {justPaid && (
          <StaggerItem>
            <p
              role="status"
              className="rounded-lg bg-gain-soft px-4 py-3 text-sm text-gain ring-1 ring-inset ring-gain/25"
            >
              Payment confirmed. If your plan below still shows the old tier,
              give the webhook a few seconds and refresh.
            </p>
          </StaggerItem>
        )}

        <StaggerItem>
          <Card>
            <CardHeader
              title="Current plan"
              icon={ShieldCheck}
              action={
                <Badge tone={active ? "gain" : "neutral"}>
                  {subscription?.status ?? "free"}
                </Badge>
              }
            />
            <CardBody className="flex flex-wrap items-end gap-x-8 gap-y-3">
              <div>
                <p className="text-[11px] uppercase tracking-[0.12em] text-ink-faint">
                  Plan
                </p>
                <p className="mt-0.5 text-lg font-semibold">
                  {plan?.name ?? "Starter"}
                </p>
              </div>
              {subscription && (
                <>
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.12em] text-ink-faint">
                      Billing period
                    </p>
                    <p className="mt-0.5 text-sm">
                      {INTERVAL_LABEL[subscription.interval]}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.12em] text-ink-faint">
                      Renews / ends
                    </p>
                    <p className="mt-0.5 font-mono text-sm tabular">
                      {subscription.currentPeriodEnd.slice(0, 10)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.12em] text-ink-faint">
                      Paid
                    </p>
                    <p className="mt-0.5 font-mono text-sm tabular">
                      {formatCurrency(subscription.amountPaidUsd)}
                      <span className="ml-1.5 text-xs text-ink-faint">
                        via{" "}
                        {subscription.provider === "manual_usd"
                          ? "USD transfer"
                          : "card"}
                      </span>
                    </p>
                  </div>
                </>
              )}
            </CardBody>
          </Card>
        </StaggerItem>

        <StaggerItem>
          <PlanCards
            currentPlan={subscription?.planCode ?? null}
            paystackAvailable={isPaystackConfigured}
          />
        </StaggerItem>

        <StaggerItem className="grid gap-4 lg:grid-cols-[1fr_1fr]">
          <ManualPaymentForm />

          <Card className="flex h-full flex-col">
            <CardHeader
              title="Your transfer requests"
              hint={`${requests.filter((r) => r.status === "pending").length} awaiting review`}
            />
            {requests.length === 0 ? (
              <EmptyState
                icon={Receipt}
                title="No transfer requests"
                description="Submit one on the left if you paid by wire or crypto."
              />
            ) : (
              <ul className="divide-y divide-border-subtle">
                {requests.map((request) => (
                  <li key={request.id} className="px-5 py-3">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium capitalize">
                        {request.planCode} ·{" "}
                        {INTERVAL_LABEL[request.interval]}
                      </span>
                      <Badge
                        tone={
                          request.status === "approved"
                            ? "gain"
                            : request.status === "rejected"
                              ? "loss"
                              : "warn"
                        }
                        className="ml-auto"
                      >
                        {request.status}
                      </Badge>
                    </div>
                    <p className="mt-0.5 font-mono text-xs text-ink-muted tabular">
                      claimed {formatCurrency(request.claimedAmountUsd)}
                      {request.approvedAmountUsd !== null &&
                        ` · approved ${formatCurrency(request.approvedAmountUsd)}`}
                      {request.grantedDays !== null &&
                        ` · ${request.grantedDays} days`}
                    </p>
                    {request.adminNote && (
                      <p className="mt-1 text-[11px] italic text-ink-faint">
                        {request.adminNote}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </StaggerItem>

        <StaggerItem>
          <Card>
            <CardHeader
              title="Payment history"
              icon={CreditCard}
              hint="Charged amount and the rate it converted at"
            />
            {payments.length === 0 ? (
              <EmptyState
                icon={CreditCard}
                title="No payments yet"
                description="Card and transfer payments both appear here."
              />
            ) : (
              <Table>
                <THead>
                  <TR>
                    <TH>Date</TH>
                    <TH>Method</TH>
                    <TH numeric>Charged</TH>
                    <TH numeric className="hidden sm:table-cell">
                      Rate
                    </TH>
                    <TH numeric>USD</TH>
                    <TH>Status</TH>
                  </TR>
                </THead>
                <TBody>
                  {payments.map((payment) => (
                    <TR key={payment.id} interactive>
                      <TD muted>
                        {(payment.paidAt ?? payment.createdAt).slice(0, 10)}
                      </TD>
                      <TD muted>
                        {payment.provider === "manual_usd"
                          ? "USD transfer"
                          : "Card"}
                      </TD>
                      <TD numeric>
                        {(payment.amountMinor / 100).toLocaleString("en-US", {
                          minimumFractionDigits: 2,
                        })}{" "}
                        <span className="text-ink-faint">
                          {payment.currency}
                        </span>
                      </TD>
                      <TD numeric muted className="hidden sm:table-cell">
                        {payment.fxRateToUsd === null
                          ? "—"
                          : payment.fxRateToUsd.toFixed(2)}
                      </TD>
                      <TD numeric>{formatCurrency(payment.amountUsd)}</TD>
                      <TD>
                        <Badge
                          tone={
                            payment.status === "succeeded"
                              ? "gain"
                              : payment.status === "failed"
                                ? "loss"
                                : "neutral"
                          }
                        >
                          {payment.status}
                        </Badge>
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </Card>
        </StaggerItem>
      </Stagger>
    </div>
  );
}
