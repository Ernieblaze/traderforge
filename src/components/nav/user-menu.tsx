"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { LogOut, Settings, ShieldCheck, User as UserIcon } from "lucide-react";
import { signOut } from "@/lib/auth/actions";
import type { AppUser } from "@/lib/auth/user";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/**
 * Avatar + account dropdown.
 *
 * Rolled by hand rather than pulling in a popover library: it needs exactly
 * three behaviors — close on outside click, close on Escape, and return focus
 * to the trigger — and those are cheaper to write than to configure.
 */
export function UserMenu({ user }: { user: AppUser | null }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!user) {
    return (
      <Link
        href="/login"
        className="rounded-lg px-3 py-1.5 text-xs font-medium text-ink-muted ring-1 ring-border-subtle transition-colors hover:text-ink hover:ring-border-strong"
      >
        Sign in
      </Link>
    );
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className={cn(
          "grid size-8 place-items-center overflow-hidden rounded-full text-xs font-semibold ring-1 transition-all duration-200",
          open
            ? "ring-2 ring-gain"
            : "bg-elevated text-ink-muted ring-border-subtle hover:ring-border-strong",
        )}
      >
        {user.avatarUrl ? (
          // Supabase avatars come from lh3.googleusercontent.com. Plain <img>
          // avoids configuring next/image remotePatterns for a 32px thumbnail.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.avatarUrl}
            alt=""
            width={32}
            height={32}
            referrerPolicy="no-referrer"
            className="size-full object-cover"
          />
        ) : (
          user.initials
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="panel absolute right-0 top-11 z-50 w-60 origin-top-right rounded-xl p-1.5 shadow-2xl shadow-black/60"
          >
            <div className="flex items-start gap-2 px-2.5 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{user.name}</p>
                <p className="truncate text-xs text-ink-faint">{user.email}</p>
              </div>
              {user.isAdmin && <Badge tone="gold">Admin</Badge>}
            </div>

            <div className="my-1 h-px bg-border-subtle" />

            <MenuLink href="/settings" icon={UserIcon} onNavigate={() => setOpen(false)}>
              Profile
            </MenuLink>
            <MenuLink href="/settings" icon={Settings} onNavigate={() => setOpen(false)}>
              Preferences
            </MenuLink>
            {user.isAdmin && (
              <MenuLink href="/admin" icon={ShieldCheck} onNavigate={() => setOpen(false)}>
                Admin console
              </MenuLink>
            )}

            <div className="my-1 h-px bg-border-subtle" />

            <form action={signOut}>
              <button
                type="submit"
                role="menuitem"
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-loss transition-colors hover:bg-loss-soft"
              >
                <LogOut className="size-4" />
                Sign out
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function MenuLink({
  href,
  icon: Icon,
  children,
  onNavigate,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
  onNavigate: () => void;
}) {
  return (
    <Link
      href={href}
      role="menuitem"
      onClick={onNavigate}
      className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-ink-muted transition-colors hover:bg-elevated hover:text-ink"
    >
      <Icon className="size-4" />
      {children}
    </Link>
  );
}
