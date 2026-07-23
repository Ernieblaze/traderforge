import Link from "next/link";
import { ArrowRight, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductPreview } from "@/components/marketing/product-preview";
import { Aurora } from "@/components/marketing/aurora";

/**
 * Landing hero.
 *
 * Copy leads with the discipline promise; the product shot to its right proves
 * it with the journal insight rather than a generic chart. The whole thing sits
 * over an animated aurora + particle field (`<Aurora>`), the headline word
 * shimmers on a moving gradient, and the preview panel bobs gently — so the
 * first thing a visitor sees is clearly *alive*, not a static screenshot.
 *
 * Entrance uses the CSS `animate-fade-up` utility (staggered by inline delay),
 * keeping the hero a server component with no client JS.
 */
export function Hero({ isAuthed }: { isAuthed: boolean }) {
  return (
    <section className="relative overflow-hidden">
      <Aurora variant="hero" />

      <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 lg:grid-cols-[1.05fr_1fr] lg:py-28">
        <div className="flex flex-col items-start">
          <span
            className="animate-fade-up inline-flex items-center gap-1.5 rounded-full bg-gold-soft px-3 py-1 text-xs font-medium text-gold ring-1 ring-inset ring-gold/25"
            style={{ animationDelay: "0ms" }}
          >
            <ShieldCheck className="size-3.5" />
            Trade like it&apos;s a business
          </span>

          <h1
            className="animate-fade-up mt-5 text-4xl font-semibold leading-[1.03] tracking-tight sm:text-5xl lg:text-6xl"
            style={{ animationDelay: "70ms" }}
          >
            Trade with
            {/* Animated gradient text — the shimmer keyframe drives it. */}
            <span className="text-shimmer block">discipline.</span>
          </h1>

          <p
            className="animate-fade-up mt-5 max-w-md text-base leading-relaxed text-ink-muted sm:text-lg"
            style={{ animationDelay: "140ms" }}
          >
            A journal that finds your leaks, position sizing that keeps you in
            the game, and analytics that tell you the truth — not just whether
            you&apos;re up today.
          </p>

          <div
            className="animate-fade-up mt-8 flex flex-wrap items-center gap-3"
            style={{ animationDelay: "210ms" }}
          >
            <Button asChild variant="primary" size="lg">
              <Link href={isAuthed ? "/dashboard" : "/login"}>
                {isAuthed ? "Go to Dashboard" : "Start free"}
                <ArrowRight />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="#features">See how it works</Link>
            </Button>
          </div>

          <p
            className="animate-fade-up mt-4 flex items-center gap-1.5 text-xs text-ink-faint"
            style={{ animationDelay: "280ms" }}
          >
            <Sparkles className="size-3.5 text-gain" />
            Free to start · No card required · Your data stays yours
          </p>
        </div>

        {/* Gentle float, plus a soft glow that pulses behind the panel. */}
        <div
          className="animate-fade-up relative"
          style={{ animationDelay: "180ms" }}
        >
          <div
            aria-hidden
            className="animate-glow absolute -inset-6 -z-10 rounded-[2rem] bg-gain/15 blur-3xl"
          />
          <div className="animate-float will-change-transform">
            <ProductPreview />
          </div>
        </div>
      </div>
    </section>
  );
}
