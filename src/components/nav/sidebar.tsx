"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { Plus, Sparkles } from "lucide-react";
import { NAV_SECTIONS, isActivePath, type NavItem } from "@/lib/nav";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Desktop sidebar. Hidden below `lg` — small screens get `<MobileNav />`.
 *
 * The active indicator is a single shared element (`layoutId`) so Framer Motion
 * slides it between links instead of cross-fading two separate pills.
 */
export function Sidebar({
  isAdmin = false,
  isPro = false,
}: {
  isAdmin?: boolean;
  isPro?: boolean;
}) {
  const pathname = usePathname();

  return (
    <aside className="panel sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-5 border-y-0 border-l-0 px-3 py-5 lg:flex">
      <Brand />

      <Button asChild variant="primary" size="md" className="mx-1">
        <Link href="/journal/new">
          <Plus />
          Log a trade
        </Link>
      </Button>

      <nav className="flex flex-1 flex-col gap-6 overflow-y-auto">
        {NAV_SECTIONS.map((section) => {
          const items = section.items.filter((i) => isAdmin || !i.adminOnly);
          if (items.length === 0) return null;

          return (
            <div key={section.title} className="flex flex-col gap-1">
              <p className="px-3 pb-1 text-[11px] font-medium uppercase tracking-[0.14em] text-ink-faint">
                {section.title}
              </p>
              {items.map((item) => (
                <SidebarLink
                  key={item.href}
                  item={item}
                  active={isActivePath(pathname, item.href)}
                />
              ))}
            </div>
          );
        })}
      </nav>

      {!isPro && <UpgradeCard />}
      <MarketStatus />
    </aside>
  );
}

function SidebarLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-200",
        active ? "text-ink" : "text-ink-muted hover:text-ink",
      )}
    >
      {active && (
        <motion.span
          layoutId="sidebar-active"
          transition={{ type: "spring", stiffness: 380, damping: 32 }}
          className="absolute inset-0 -z-10 rounded-lg bg-elevated ring-1 ring-border-strong"
        />
      )}
      {/* Emerald rail on the active item — reads at a glance in peripheral vision. */}
      {active && (
        <motion.span
          layoutId="sidebar-active-rail"
          transition={{ type: "spring", stiffness: 380, damping: 32 }}
          className="absolute -left-3 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r-full bg-gain"
        />
      )}
      <Icon
        className={cn(
          "size-4 shrink-0 transition-colors duration-200",
          active ? "text-gain" : "text-ink-faint group-hover:text-ink-muted",
        )}
      />
      {item.label}
    </Link>
  );
}

function Brand() {
  return (
    <Link href="/dashboard" className="flex items-center gap-2.5 px-3">
      <span className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-gain to-emerald-700 text-sm font-bold text-canvas shadow-lg shadow-gain/20">
        TF
      </span>
      <span className="text-[15px] font-semibold tracking-tight">
        Trader<span className="text-gold">Forge</span>
      </span>
    </Link>
  );
}

function UpgradeCard() {
  return (
    <Link
      href="/billing"
      className="group mx-1 rounded-xl bg-gradient-to-br from-gold/15 to-transparent p-3 ring-1 ring-gold/20 transition-colors hover:ring-gold/40"
    >
      <p className="flex items-center gap-1.5 text-xs font-semibold text-gold">
        <Sparkles className="size-3.5" />
        Go Pro
      </p>
      <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">
        Real-time data, unlimited alerts and full journal analytics.
      </p>
    </Link>
  );
}

/** Live-market pill pinned to the bottom of the rail. */
function MarketStatus() {
  return (
    <div className="mx-1 flex items-center gap-2.5 rounded-lg border border-border-subtle bg-canvas/60 px-3 py-2.5">
      <span className="relative grid size-2 place-items-center">
        <span className="absolute size-2 rounded-full bg-gain animate-pulse-ring" />
        <span className="size-2 rounded-full bg-gain" />
      </span>
      <span className="text-xs font-medium text-ink-muted">Markets open</span>
      <span className="ml-auto font-mono text-[11px] text-ink-faint tabular">
        NYSE
      </span>
    </div>
  );
}
