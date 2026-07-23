import type { Metadata } from "next";
import {
  BadgeDollarSign,
  Banknote,
  Inbox,
  ShieldCheck,
  TrendingUp,
  Users,
} from "lucide-react";
import { Card, CardHeader, CardBody } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Stagger, StaggerItem } from "@/components/ui/motion";
import { StatCard } from "@/components/dashboard/stat-card";
import { UserTable } from "@/components/admin/user-table";
import { ApprovalQueue } from "@/components/admin/approval-queue";
import { ReferralAdmin } from "@/components/admin/referral-admin";
import { requireAdmin } from "@/lib/admin/guard";
import {
  computeAnalytics,
  listPendingManualRequests,
  listUsers,
} from "@/lib/admin/queries";
import {
  listPartners,
  listWithdrawals,
} from "@/lib/referrals/admin-queries";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Admin",
  // Never index an internal console.
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  // Throws notFound() for non-admins. The RLS policies are the real control;
  // this keeps a non-admin from ever rendering the console at all.
  const admin = await requireAdmin();

  const [users, requests, partners, withdrawals] = await Promise.all([
    listUsers(),
    listPendingManualRequests(),
    listPartners(),
    listWithdrawals(),
  ]);
  const analytics = computeAnalytics(users, requests);

  return (
    <div className="mx-auto w-full max-w-7xl">
      <Stagger className="flex flex-col gap-5">
        <StaggerItem className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
              <ShieldCheck className="size-4 text-gold" />
              Admin console
            </h2>
            <p className="text-sm text-ink-muted">
              Signed in as {admin.email}. Every override you make is written to
              the audit log.
            </p>
          </div>
          {analytics.pendingRequests > 0 && (
            <Badge tone="warn">
              <Inbox />
              {analytics.pendingRequests} awaiting review
            </Badge>
          )}
        </StaggerItem>

        {!isSupabaseConfigured && (
          <StaggerItem>
            <p className="rounded-lg bg-warn/10 px-3.5 py-2.5 text-xs text-warn ring-1 ring-inset ring-warn/25">
              Showing sample data — Supabase isn&apos;t configured, so no real
              accounts are being read. Approving a request here will fail
              rather than silently pretend to work.
            </p>
          </StaggerItem>
        )}

        <StaggerItem className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          <StatCard
            label="Users"
            value={analytics.totalUsers}
            format="integer"
            icon={Users}
          />
          <StatCard
            label="MRR"
            value={analytics.mrrUsd}
            format="currency"
            icon={TrendingUp}
          />
          <StatCard
            label="Lifetime revenue"
            value={analytics.lifetimeRevenueUsd}
            format="currency"
            icon={BadgeDollarSign}
          />
          <StatCard
            label="Conversion"
            value={analytics.conversionPercent}
            format="percent"
            icon={ShieldCheck}
          />
        </StaggerItem>

        <StaggerItem>
          <Card>
            <CardHeader
              title="Manual payment review"
              icon={Banknote}
              hint="Approve a different amount and duration than the list plan"
            />
            <ApprovalQueue requests={requests} />
          </Card>
        </StaggerItem>

        <StaggerItem>
          <ReferralAdmin partners={partners} withdrawals={withdrawals} />
        </StaggerItem>

        <StaggerItem className="grid gap-4 xl:grid-cols-[2fr_1fr]">
          <Card>
            <CardHeader
              title="Users"
              icon={Users}
              hint={`${analytics.activeSubscriptions} active subscriptions`}
            />
            <UserTable users={users} />
          </Card>

          <Card>
            <CardHeader title="Revenue mix" />
            <CardBody className="flex flex-col gap-4 text-xs leading-relaxed text-ink-muted">
              <Figure
                label="Paid accounts"
                value={`${analytics.paidUsers} of ${analytics.totalUsers}`}
              />
              <Figure
                label="Paid via USD transfer"
                value={`${analytics.manualShareOfPaid.toFixed(0)}% of active subs`}
              />
              <Figure
                label="Pending review"
                value={`${analytics.pendingRequests} request${analytics.pendingRequests === 1 ? "" : "s"}`}
              />

              <p className="border-t border-border-subtle pt-3 text-ink-faint">
                MRR normalizes every interval to a monthly figure — an annual
                plan sold today contributes one twelfth, not the full amount.
                Without that, revenue charts spike on the day a yearly plan
                closes and look like churn the month after.
              </p>
              <p className="text-ink-faint">
                Card payments are charged in the Paystack settlement currency
                and converted for reporting. Each payment row stores the rate
                used, so these totals stay reconcilable against a Paystack
                statement even after rates move.
              </p>
            </CardBody>
          </Card>
        </StaggerItem>
      </Stagger>
    </div>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-2">
      <span>{label}</span>
      <span className="ml-auto font-mono text-sm text-ink tabular">
        {value}
      </span>
    </div>
  );
}
