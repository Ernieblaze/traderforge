import type { Metadata } from "next";
import {
  Banknote,
  Clock,
  Coins,
  Users,
  Wallet,
} from "lucide-react";
import { Card, CardHeader, CardBody, EmptyState } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Stagger, StaggerItem } from "@/components/ui/motion";
import { StatCard } from "@/components/dashboard/stat-card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { ApplyForm } from "@/components/referrals/apply-form";
import { ShareCode } from "@/components/referrals/share-code";
import { WithdrawalForm } from "@/components/referrals/withdrawal-form";
import {
  getMyPartner,
  getPartnerDashboard,
  referralLink,
} from "@/lib/referrals/queries";
import { formatCurrency } from "@/lib/format";

export const metadata: Metadata = { title: "Referrals" };

export default async function ReferralsPage() {
  const partner = await getMyPartner();

  // Not a partner yet (or hasn't applied) → show the pitch + application.
  if (!partner) {
    return (
      <div className="mx-auto w-full max-w-2xl">
        <Stagger className="flex flex-col gap-4">
          <StaggerItem>
            <h2 className="text-lg font-semibold tracking-tight">
              Referral program
            </h2>
            <p className="text-sm text-ink-muted">
              Share TraderForge, earn a cut of what the people you refer pay.
            </p>
          </StaggerItem>
          <StaggerItem>
            <ApplyForm />
          </StaggerItem>
        </Stagger>
      </div>
    );
  }

  // Applied but not yet approved → holding screen.
  if (partner.status !== "approved") {
    return (
      <div className="mx-auto w-full max-w-2xl">
        <Card>
          <CardHeader title="Referral program" icon={Clock} />
          <CardBody>
            <PendingState status={partner.status} note={partner.adminNote} />
          </CardBody>
        </Card>
      </div>
    );
  }

  const { balance, referralCount, commissions, withdrawals } =
    await getPartnerDashboard(partner);

  return (
    <div className="mx-auto w-full max-w-6xl">
      <Stagger className="flex flex-col gap-5">
        <StaggerItem className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">
              Referral partner
            </h2>
            <p className="text-sm text-ink-muted">
              Earning {(partner.commissionRate * 100).toFixed(0)}% on every
              payment your referrals make.
            </p>
          </div>
          <Badge tone="gain">Active</Badge>
        </StaggerItem>

        <StaggerItem className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          <StatCard
            label="Available"
            value={balance.availableUsd}
            format="currency"
            icon={Wallet}
          />
          <StatCard
            label="Lifetime earned"
            value={balance.lifetimeEarnedUsd}
            format="currency"
            icon={Coins}
          />
          <StatCard
            label="Paid out"
            value={balance.paidUsd}
            format="currency"
            icon={Banknote}
          />
          <StatCard
            label="Referrals"
            value={referralCount}
            format="integer"
            icon={Users}
          />
        </StaggerItem>

        <StaggerItem>
          <Card>
            <CardHeader title="Share & earn" icon={Users} />
            <CardBody className="flex flex-col gap-4">
              <ShareCode
                code={partner.code}
                link={referralLink(partner.code)}
              />
              <p className="text-[11px] leading-relaxed text-ink-faint">
                Anyone who signs up through your link within 30 days of clicking
                it is credited to you — permanently. You earn{" "}
                {(partner.commissionRate * 100).toFixed(0)}% every time they pay,
                including renewals.
              </p>
            </CardBody>
          </Card>
        </StaggerItem>

        <StaggerItem className="grid gap-4 lg:grid-cols-[1fr_1fr]">
          <Card>
            <CardHeader title="Withdraw" icon={Banknote} />
            <CardBody>
              <WithdrawalForm balance={balance} />
            </CardBody>
          </Card>

          <Card className="flex h-full flex-col">
            <CardHeader
              title="Withdrawal history"
              hint={`${withdrawals.filter((w) => w.status === "pending").length} pending`}
            />
            {withdrawals.length === 0 ? (
              <EmptyState
                icon={Banknote}
                title="No withdrawals yet"
                description="Requests appear here once you make one."
              />
            ) : (
              <ul className="divide-y divide-border-subtle">
                {withdrawals.map((w) => (
                  <li
                    key={w.id}
                    className="flex items-center gap-3 px-5 py-2.5"
                  >
                    <span className="font-mono text-sm tabular">
                      {formatCurrency(w.amountUsd)}
                    </span>
                    <span className="text-[11px] text-ink-faint">
                      {w.createdAt.slice(0, 10)}
                    </span>
                    <Badge
                      tone={
                        w.status === "paid"
                          ? "gain"
                          : w.status === "rejected"
                            ? "loss"
                            : "warn"
                      }
                      className="ml-auto"
                    >
                      {w.status}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </StaggerItem>

        <StaggerItem>
          <Card>
            <CardHeader
              title="Commission history"
              icon={Coins}
              hint={`${commissions.length} entries`}
            />
            {commissions.length === 0 ? (
              <EmptyState
                icon={Coins}
                title="No commissions yet"
                description="You'll earn here the first time someone you referred makes a payment."
              />
            ) : (
              <Table>
                <THead>
                  <TR>
                    <TH>Date</TH>
                    <TH numeric className="hidden sm:table-cell">
                      Their payment
                    </TH>
                    <TH numeric>Rate</TH>
                    <TH numeric>You earned</TH>
                    <TH>Status</TH>
                  </TR>
                </THead>
                <TBody>
                  {commissions.map((c) => (
                    <TR key={c.id} interactive>
                      <TD muted>{c.createdAt.slice(0, 10)}</TD>
                      <TD numeric muted className="hidden sm:table-cell">
                        {formatCurrency(c.sourceAmountUsd)}
                      </TD>
                      <TD numeric muted>
                        {(c.rateApplied * 100).toFixed(0)}%
                      </TD>
                      <TD numeric className="font-medium text-gain">
                        {formatCurrency(c.amountUsd)}
                      </TD>
                      <TD>
                        <Badge
                          tone={
                            c.status === "reversed"
                              ? "loss"
                              : c.status === "paid"
                                ? "neutral"
                                : "gain"
                          }
                        >
                          {c.status}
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

function PendingState({
  status,
  note,
}: {
  status: string;
  note: string | null;
}) {
  if (status === "rejected") {
    return (
      <div className="flex flex-col gap-2 py-4">
        <Badge tone="loss">Application declined</Badge>
        <p className="text-sm text-ink-muted">
          {note ?? "Your application wasn't approved this time."}
        </p>
      </div>
    );
  }

  if (status === "suspended") {
    return (
      <div className="flex flex-col gap-2 py-4">
        <Badge tone="warn">Suspended</Badge>
        <p className="text-sm text-ink-muted">
          {note ??
            "Your partner account is paused. Your balance and history are kept."}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-2 py-8 text-center">
      <span className="grid size-10 place-items-center rounded-full bg-elevated text-ink-faint">
        <Clock className="size-4.5" />
      </span>
      <p className="text-sm font-medium">Application under review</p>
      <p className="max-w-sm text-xs text-ink-faint">
        An admin is reviewing your application. You&apos;ll be able to share your
        link and start earning as soon as it&apos;s approved.
      </p>
    </div>
  );
}
