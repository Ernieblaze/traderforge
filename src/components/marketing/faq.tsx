import { Reveal } from "@/components/ui/motion";

/**
 * FAQ.
 *
 * Native <details>/<summary> so it's an accordion with zero client JS — it
 * expands without hydration, works if scripts fail, and is accessible by
 * default. The questions answer the real objections a trader has before
 * signing up: privacy, lock-in, and what's actually free.
 */

const FAQS: { q: string; a: string }[] = [
  {
    q: "Is my trading data private?",
    a: "Yes. Every row is protected by database-level security — only you can read your own trades, alerts, and journal. Not other users, and not by accident.",
  },
  {
    q: "Do I have to connect my broker?",
    a: "No. You log trades yourself, which is also what makes the journal honest — you record the setup and how you felt, not just the fill. Automatic broker sync is on the roadmap.",
  },
  {
    q: "What do I get for free?",
    a: "The full journal, performance statistics, the risk calculator, and a few active alerts. Pro adds real-time data, unlimited alerts, Telegram delivery, structure detection, and AI performance analysis.",
  },
  {
    q: "How do alerts reach me?",
    a: "In-app, and on Telegram if you connect it. You set the rule — a price level, an RSI cross, a fair value gap — and TraderForge watches the market so you don't have to.",
  },
  {
    q: "Can I pay without a card?",
    a: "Yes. Pay by card through Paystack, or by USD bank/crypto transfer — an admin verifies the transfer and activates your plan, including partial or custom arrangements.",
  },
  {
    q: "Can I cancel anytime?",
    a: "Anytime. Your plan runs to the end of the period you paid for, and your journal history is always yours.",
  },
];

export function Faq() {
  return (
    <section id="faq" className="scroll-mt-20 py-20">
      <div className="mx-auto max-w-3xl px-5">
        <Reveal className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gain">
            Questions
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            Everything else
          </h2>
        </Reveal>

        <div className="mt-10 flex flex-col gap-3">
          {FAQS.map((item, index) => (
            <Reveal key={item.q} delay={index * 0.04}>
              <details className="panel group rounded-xl px-5 py-4 [&_summary]:list-none">
                <summary className="flex cursor-pointer items-center gap-3 text-sm font-medium">
                  {item.q}
                  <span className="ml-auto grid size-5 shrink-0 place-items-center rounded-full bg-elevated text-ink-faint transition-transform duration-200 group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                  {item.a}
                </p>
              </details>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
