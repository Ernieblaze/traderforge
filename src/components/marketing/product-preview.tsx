import { Brain, Flame, Target, TriangleAlert } from "lucide-react";
import { Sparkline } from "@/components/ui/sparkline";
import { Meter } from "@/components/ui/meter";

/**
 * The hero's product shot.
 *
 * A composed "screenshot" built from the real UI primitives rather than an
 * image file — so it always matches the live app, renders crisp at any size,
 * and needs no asset pipeline. It deliberately foregrounds the *discipline*
 * story (a behavioral insight, real performance stats, portfolio heat) because
 * that's the positioning: the thing a screenshot of yet another candlestick
 * chart wouldn't sell.
 *
 * All numbers are inline marketing figures — not wired to anything.
 */
export function ProductPreview() {
  const equity = [
    142, 141, 144, 143, 147, 149, 148, 152, 151, 155, 158, 157, 162, 166, 165,
    170, 174, 179, 184,
  ];

  return (
    <div className="relative">
      {/* Faux browser chrome so it reads as "the app", not a floating card. */}
      <div className="panel overflow-hidden rounded-2xl shadow-2xl shadow-black/50 ring-1 ring-border-subtle">
        <div className="flex items-center gap-1.5 border-b border-border-subtle bg-canvas/60 px-4 py-2.5">
          <span className="size-2.5 rounded-full bg-loss/60" />
          <span className="size-2.5 rounded-full bg-warn/60" />
          <span className="size-2.5 rounded-full bg-gain/60" />
          <span className="ml-3 font-mono text-[11px] text-ink-faint">
            traderforge.app/journal
          </span>
        </div>

        <div className="grid gap-3 p-4 sm:grid-cols-2">
          {/* Performance stats — the "do I have an edge" numbers. */}
          <div className="col-span-full grid grid-cols-3 gap-3">
            <Stat label="Win rate" value="63.4%" icon={Target} />
            <Stat label="Profit factor" value="2.42" icon={Flame} tone="gain" />
            <Stat label="Expectancy" value="+$84" icon={Target} tone="gain" />
          </div>

          {/* Equity curve. */}
          <div className="rounded-xl bg-canvas/50 p-4 ring-1 ring-border-subtle">
            <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-ink-faint">
              Equity — 90 days
            </p>
            <p className="mt-1 font-mono text-lg font-semibold text-gain tabular">
              +$41,320
            </p>
            <div className="mt-2">
              <Sparkline data={equity} direction="up" width={220} height={44} />
            </div>
          </div>

          {/* The behavioral insight — the discipline hook, front and center. */}
          <div className="rounded-xl bg-gradient-to-br from-gold/[0.08] to-transparent p-4 ring-1 ring-gold/20">
            <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-gold">
              <Brain className="size-3" />
              What your journal found
            </p>
            <p className="mt-2 flex items-start gap-1.5 text-xs font-medium">
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-loss" />
              Trades tagged &quot;revenge&quot; lose money
            </p>
            <p className="mt-1 pl-5 text-[11px] leading-relaxed text-ink-muted">
              5 trades, 20% win rate, −$740 net. Add a rule: if you feel it,
              don&apos;t take the entry.
            </p>
          </div>

          {/* Portfolio heat. */}
          <div className="col-span-full rounded-xl bg-canvas/50 p-4 ring-1 ring-border-subtle">
            <div className="mb-1.5 flex items-baseline gap-2">
              <span className="text-xs font-medium text-ink-muted">
                Portfolio heat
              </span>
              <span className="ml-auto font-mono text-xs text-ink-muted tabular">
                4.8% <span className="text-ink-faint">/ 6% limit</span>
              </span>
            </div>
            <Meter value={80} tone="warn" label="Portfolio heat" />
            <p className="mt-1.5 text-[11px] text-ink-faint">
              If every stop filled at once you&apos;d lose $840. Comfortable, but
              climbing.
            </p>
          </div>
        </div>
      </div>

      {/* Soft glow underneath, tying it to the hero's ambient wash. */}
      <div
        aria-hidden
        className="absolute inset-x-8 -bottom-6 -z-10 h-24 rounded-full bg-gain/20 blur-3xl"
      />
    </div>
  );
}

function Stat({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  icon: typeof Target;
  tone?: "gain";
}) {
  return (
    <div className="rounded-xl bg-canvas/50 p-3 ring-1 ring-border-subtle">
      <p className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-[0.1em] text-ink-faint">
        <Icon className="size-3" />
        {label}
      </p>
      <p
        className={`mt-1 font-mono text-base font-semibold tabular ${
          tone === "gain" ? "text-gain" : ""
        }`}
      >
        {value}
      </p>
    </div>
  );
}
