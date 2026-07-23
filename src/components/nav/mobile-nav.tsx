"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { MoreHorizontal } from "lucide-react";
import {
  MOBILE_PRIMARY_ITEMS,
  MOBILE_SECONDARY_ITEMS,
  isActivePath,
  type NavItem,
} from "@/lib/nav";
import { cn } from "@/lib/utils";

/**
 * Bottom tab bar for phones and small tablets — hidden from `lg` up.
 *
 * Four routes get a permanent tab; the rest live behind "More", which opens a
 * bottom sheet. Sits above the iOS home indicator via `safe-area-inset-bottom`;
 * the shell reserves matching padding so content is never trapped underneath.
 */
export function MobileNav({ isAdmin = false }: { isAdmin?: boolean }) {
  const pathname = usePathname();

  // Store *where* the sheet was opened rather than a boolean. The open state is
  // then derived, so any navigation — including browser back — closes it for
  // free, with no effect syncing state to the router.
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  const sheetOpen = openedAt === pathname;
  const closeSheet = useCallback(() => setOpenedAt(null), []);

  const secondary = MOBILE_SECONDARY_ITEMS.filter(
    (i) => isAdmin || !i.adminOnly,
  );
  const secondaryActive = secondary.some((i) => isActivePath(pathname, i.href));

  // Prevent the page behind the sheet from scrolling under the user's finger.
  useEffect(() => {
    if (!sheetOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [sheetOpen]);

  return (
    <>
      <AnimatePresence>
        {sheetOpen && <MoreSheet items={secondary} onClose={closeSheet} />}
      </AnimatePresence>

      <nav
        className="panel fixed inset-x-0 bottom-0 z-40 border-x-0 border-b-0 pb-[env(safe-area-inset-bottom)] lg:hidden"
        aria-label="Primary"
      >
        <ul className="flex items-stretch">
          {MOBILE_PRIMARY_ITEMS.map((item) => (
            <li key={item.href} className="flex-1">
              <TabLink item={item} active={isActivePath(pathname, item.href)} />
            </li>
          ))}

          <li className="flex-1">
            <button
              type="button"
              onClick={() => setOpenedAt(pathname)}
              aria-haspopup="dialog"
              aria-expanded={sheetOpen}
              className={cn(
                "relative flex w-full flex-col items-center gap-1 px-1 pb-2 pt-2.5 text-[11px] font-medium transition-colors duration-200",
                secondaryActive || sheetOpen
                  ? "text-gain"
                  : "text-ink-faint active:text-ink-muted",
              )}
            >
              {secondaryActive && <ActiveBar />}
              <MoreHorizontal className="size-5" />
              More
            </button>
          </li>
        </ul>
      </nav>
    </>
  );
}

function TabLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex flex-col items-center gap-1 px-1 pb-2 pt-2.5 text-[11px] font-medium transition-colors duration-200",
        active ? "text-gain" : "text-ink-faint active:text-ink-muted",
      )}
    >
      {active && <ActiveBar />}
      <Icon className="size-5" />
      {item.label}
    </Link>
  );
}

/** Shared indicator — one element across all tabs, so it slides between them. */
function ActiveBar() {
  return (
    <motion.span
      layoutId="mobile-active"
      transition={{ type: "spring", stiffness: 420, damping: 34 }}
      className="absolute inset-x-4 top-0 h-0.5 rounded-full bg-gain"
    />
  );
}

function MoreSheet({
  items,
  onClose,
}: {
  items: NavItem[];
  onClose: () => void;
}) {
  const pathname = usePathname();

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={onClose}
        className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
      />

      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="More navigation"
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", stiffness: 380, damping: 38 }}
        // Drag-to-dismiss: only downward, and only past a real commitment.
        drag="y"
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.4 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > 90 || info.velocity.y > 500) onClose();
        }}
        className="panel fixed inset-x-0 bottom-0 z-50 rounded-t-2xl border-x-0 border-b-0 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-2.5 lg:hidden"
      >
        <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-border-strong" />

        <ul className="px-3 pb-1">
          {items.map((item) => {
            const active = isActivePath(pathname, item.href);
            const Icon = item.icon;

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onClose}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors",
                    active
                      ? "bg-elevated text-ink"
                      : "text-ink-muted active:bg-elevated",
                  )}
                >
                  <Icon
                    className={cn(
                      "size-4.5",
                      active ? "text-gain" : "text-ink-faint",
                    )}
                  />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </motion.div>
    </>
  );
}
