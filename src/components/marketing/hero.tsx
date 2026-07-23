import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductPreview } from "@/components/marketing/product-preview";

/**
 * Landing hero.
 *
 * Copy leads with the discipline promise, not a feature list — the headline
 * makes a claim about *how you'll trade*, and the product shot to its right
 * proves it with the journal insight rather than a generic chart. Entrance
 * uses the CSS `animate-fade-up` utility (staggered by inline delay) so the
 * whole hero stays a server component with no client JS.
 */
export function Hero({ isAuthed }: { isAuthed: boolean }) {
  return (
    <section className="relative overflow-hidden">
      <AmbientGlow />

      <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 lg:grid-cols-[1.05fr_1fr] lg:py-24">
        <div className="flex flex-col items-start">
          <span
            className="animate-fade-up inline-flex items-center gap-1.5 rounded-full bg-gold-soft px-3 py-1 text-xs font-medium text-gold ring-1 ring-inset ring-gold/25"
            style={{ animationDelay: "0ms" }}
          >
            <ShieldCheck className="size-3.5" />
            Trade like it&apos;s a business
          </span>

          <h1
            className="animate-fade-up mt-5 text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl"
            style={{ animationDelay: "70ms" }}
          >
            Trade with
            <span className="block bg-gradient-to-r from-gain to-emerald-400 bg-clip-text text-transparent">
              discipline.
            </span>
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
            className="animate-fade-up mt-4 text-xs text-ink-faint"
            style={{ animationDelay: "280ms" }}
          >
            Free to start · No card required · Your data stays yours
          </p>
        </div>

        <div
          className="animate-fade-up"
          style={{ animationDelay: "180ms" }}
        >
          <ProductPreview />
        </div>
      </div>
    </section>
  );
}

function AmbientGlow() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
      <div className="absolute -top-40 left-1/4 size-[42rem] -translate-x-1/2 rounded-full bg-gain/10 blur-[130px]" />
      <div className="absolute -top-20 right-0 size-[32rem] rounded-full bg-gold/[0.07] blur-[130px]" />
    </div>
  );
}
