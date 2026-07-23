import {
  BellRing,
  BookOpen,
  Brain,
  CandlestickChart,
  Gauge,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Reveal } from "@/components/ui/motion";
import { cn } from "@/lib/utils";

/**
 * Feature grid.
 *
 * Ordered by the positioning: journal, risk, and analysis lead (the discipline
 * story), with charts/alerts/portfolio as the supporting cast. Each card is a
 * claim about an outcome, not a spec — "finds the patterns", "before it
 * happens" — so the reader pictures using it, not a checklist.
 */

type Feature = {
  icon: LucideIcon;
  title: string;
  body: string;
  /** The two lead features get more visual weight. */
  featured?: boolean;
};

const FEATURES: Feature[] = [
  {
    icon: BookOpen,
    title: "A journal that finds your leaks",
    body: "Log every trade with its setup and how you felt entering. TraderForge groups them and tells you which setups actually pay — and which emotions quietly cost you money.",
    featured: true,
  },
  {
    icon: Gauge,
    title: "Risk sizing that keeps you alive",
    body: "Size every position from your stop, not a guess. See your total portfolio heat and know exactly what a bad day costs — before it happens, not after.",
    featured: true,
  },
  {
    icon: Brain,
    title: "Analytics that tell the truth",
    body: "Profit factor, expectancy, R-multiples, win rate by setup. The numbers that say whether you have an edge — not just whether you're green today.",
  },
  {
    icon: BellRing,
    title: "Alerts on your rules",
    body: "Price levels, RSI, EMA crosses, fair value gaps, order blocks. Set the condition once; get it in-app and on Telegram the moment it fires.",
  },
  {
    icon: CandlestickChart,
    title: "Charts that show structure",
    body: "Candlesticks with automatic fair-value-gap and order-block detection. See where price is likely to react, not just where it's been.",
  },
  {
    icon: Wallet,
    title: "Portfolio at a glance",
    body: "Every open position, how your capital is allocated, and your concentration risk — in one view you can read in five seconds.",
  },
];

export function Features() {
  return (
    <section id="features" className="scroll-mt-20 py-20">
      <div className="mx-auto max-w-6xl px-5">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gain">
            Everything in one place
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            Built for traders who treat it like a craft
          </h2>
          <p className="mt-4 text-base text-ink-muted">
            Most tools help you find trades. TraderForge helps you keep the ones
            that work and cut the habits that don&apos;t.
          </p>
        </Reveal>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature, index) => (
            <Reveal key={feature.title} delay={index * 0.06}>
              <FeatureCard feature={feature} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function FeatureCard({ feature }: { feature: Feature }) {
  const Icon = feature.icon;

  return (
    <div
      className={cn(
        "panel panel-interactive flex h-full flex-col rounded-xl p-6",
        feature.featured && "ring-1 ring-gain/20",
      )}
    >
      <span
        className={cn(
          "grid size-10 place-items-center rounded-lg",
          feature.featured
            ? "bg-gain-soft text-gain"
            : "bg-elevated text-ink-muted",
        )}
      >
        <Icon className="size-5" strokeWidth={2} />
      </span>
      <h3 className="mt-4 text-base font-semibold tracking-tight">
        {feature.title}
      </h3>
      <p className="mt-2 text-sm leading-relaxed text-ink-muted">
        {feature.body}
      </p>
    </div>
  );
}
