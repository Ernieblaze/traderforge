import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";

/**
 * Public marketing header.
 *
 * Separate from the app's `Topbar` on purpose — a logged-out visitor gets
 * navigation to marketing sections and a single conversion CTA, not the app
 * chrome. The CTA target flips based on whether the visitor is already signed
 * in, so a returning user is one click from their dashboard.
 */
export function SiteHeader({ isAuthed }: { isAuthed: boolean }) {
  return (
    <header className="panel sticky top-0 z-40 border-x-0 border-t-0">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-5">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-gain to-emerald-700 text-sm font-bold text-canvas shadow-lg shadow-gain/20">
            TF
          </span>
          <span className="text-[15px] font-semibold tracking-tight">
            Trader<span className="text-gold">Forge</span>
          </span>
        </Link>

        {/* Anchor links — hidden on mobile where the page is a single scroll. */}
        <nav className="ml-4 hidden items-center gap-6 md:flex">
          {[
            ["Features", "#features"],
            ["Pricing", "#pricing"],
            ["Referrals", "#referrals"],
            ["FAQ", "#faq"],
          ].map(([label, href]) => (
            <Link
              key={href}
              href={href}
              className="text-sm text-ink-muted transition-colors hover:text-ink"
            >
              {label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          {isAuthed ? (
            <Button asChild variant="primary" size="sm">
              <Link href="/dashboard">
                Go to Dashboard
                <ArrowRight />
              </Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
                <Link href="/login">Sign in</Link>
              </Button>
              <Button asChild variant="primary" size="sm">
                <Link href="/login">
                  Start free
                  <ArrowRight />
                </Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
