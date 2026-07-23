import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/card";
import { Users } from "lucide-react";
import type { AdminUserRow } from "@/lib/admin/queries";
import { INTERVAL_LABEL } from "@/lib/billing/plans";
import { formatCurrency } from "@/lib/format";

/**
 * User overview.
 *
 * Reads the `admin_user_overview` view, which is declared `security_invoker`
 * so RLS still applies — a view without that flag runs as its owner and would
 * quietly bypass every policy underneath it.
 */
export function UserTable({ users }: { users: AdminUserRow[] }) {
  if (users.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="No users yet"
        description="Accounts appear here as soon as anyone signs up."
      />
    );
  }

  return (
    <>
      <div className="hidden md:block">
        <Table>
          <THead>
            <TR>
              <TH>User</TH>
              <TH>Plan</TH>
              <TH className="hidden lg:table-cell">Method</TH>
              <TH numeric className="hidden lg:table-cell">
                Paid
              </TH>
              <TH numeric>Renews</TH>
              <TH numeric className="hidden xl:table-cell">
                Activity
              </TH>
            </TR>
          </THead>
          <TBody>
            {users.map((user) => (
              <TR key={user.id} interactive>
                <TD>
                  <span className="font-medium">
                    {user.fullName ?? "—"}
                  </span>
                  <span className="block text-[11px] text-ink-faint">
                    {user.email}
                  </span>
                </TD>
                <TD>
                  <PlanBadge user={user} />
                </TD>
                <TD muted className="hidden lg:table-cell">
                  {user.provider === "manual_usd"
                    ? "USD transfer"
                    : user.provider === "paystack"
                      ? "Card"
                      : "—"}
                </TD>
                <TD numeric muted className="hidden lg:table-cell">
                  {user.amountPaidUsd === null
                    ? "—"
                    : formatCurrency(user.amountPaidUsd)}
                </TD>
                <TD numeric muted>
                  {user.currentPeriodEnd?.slice(0, 10) ?? "—"}
                </TD>
                <TD numeric muted className="hidden xl:table-cell">
                  {user.tradeCount} trades
                  <span className="block text-[11px] text-ink-faint">
                    {user.ruleCount} rules
                  </span>
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </div>

      <ul className="divide-y divide-border-subtle md:hidden">
        {users.map((user) => (
          <li key={user.id} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">
                {user.fullName ?? user.email}
              </p>
              <p className="truncate text-[11px] text-ink-faint">
                {user.tradeCount} trades · {user.ruleCount} rules
              </p>
            </div>
            <div className="ml-auto shrink-0">
              <PlanBadge user={user} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

function PlanBadge({ user }: { user: AdminUserRow }) {
  if (!user.planCode) return <Badge tone="neutral">Free</Badge>;

  // Resolved at query time — see AdminUserRow.isExpired.
  const expired = user.isExpired;

  const tone =
    user.subscriptionStatus === "active" && !expired
      ? user.planCode === "elite"
        ? "gold"
        : "gain"
      : user.subscriptionStatus === "past_due"
        ? "warn"
        : "neutral";

  return (
    <span className="flex flex-col items-start gap-0.5">
      <Badge tone={tone} className="capitalize">
        {user.planCode}
      </Badge>
      {user.interval && (
        <span className="text-[10px] text-ink-faint">
          {INTERVAL_LABEL[user.interval]}
          {expired && " · expired"}
        </span>
      )}
    </span>
  );
}
