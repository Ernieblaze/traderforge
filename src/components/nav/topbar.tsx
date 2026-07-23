"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Search } from "lucide-react";
import { titleForPath } from "@/lib/nav";
import { UserMenu } from "@/components/nav/user-menu";
import { ThemeToggle } from "@/components/theme-toggle";
import type { AppUser } from "@/lib/auth/user";

/**
 * Sticky page header.
 *
 * Derives its title from the route so pages never have to pass one down, and
 * carries the brand mark on mobile where the sidebar is hidden.
 */
export function Topbar({
  user,
  unreadAlerts = 0,
}: {
  user: AppUser | null;
  unreadAlerts?: number;
}) {
  const pathname = usePathname();

  return (
    <header className="panel sticky top-0 z-30 flex h-14 items-center gap-3 border-x-0 border-t-0 px-4 lg:px-6">
      {/* Sidebar owns the brand from `lg` up. */}
      <Link href="/dashboard" className="flex items-center gap-2 lg:hidden">
        <span className="grid size-7 place-items-center rounded-md bg-gradient-to-br from-gain to-emerald-700 text-[11px] font-bold text-canvas">
          TF
        </span>
      </Link>

      <h1 className="truncate text-sm font-semibold tracking-tight lg:text-base">
        {titleForPath(pathname)}
      </h1>

      <div className="ml-auto flex items-center gap-1.5">
        {/* Desktop gets the full search affordance; mobile just the icon. */}
        <button
          type="button"
          className="hidden h-9 items-center gap-2 rounded-lg px-3 text-xs text-ink-faint ring-1 ring-border-subtle transition-colors hover:text-ink-muted hover:ring-border-strong md:flex"
        >
          <Search className="size-3.5" />
          Search markets
          <kbd className="ml-3 rounded border border-border-subtle bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-ink-faint">
            ⌘K
          </kbd>
        </button>

        <button
          type="button"
          aria-label="Search markets"
          className="grid size-9 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-elevated hover:text-ink md:hidden"
        >
          <Search className="size-4" />
        </button>

        <Link
          href="/alerts"
          aria-label={
            unreadAlerts > 0
              ? `Notifications, ${unreadAlerts} unread`
              : "Notifications"
          }
          className="relative grid size-9 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-elevated hover:text-ink"
        >
          <Bell className="size-4" />
          {unreadAlerts > 0 && (
            <span className="absolute right-1.5 top-1.5 grid min-w-4 place-items-center rounded-full bg-gold px-1 text-[9px] font-bold text-canvas">
              {unreadAlerts > 9 ? "9+" : unreadAlerts}
            </span>
          )}
        </Link>

        <ThemeToggle />

        <div className="ml-1">
          <UserMenu user={user} />
        </div>
      </div>
    </header>
  );
}
