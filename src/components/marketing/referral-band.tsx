import Link from "next/link";
import { ArrowRight, Gift } from "lucide-react";
import { Reveal } from "@/components/ui/motion";
import { Button } from "@/components/ui/button";
import { DEFAULT_COMMISSION_RATE } from "@/lib/referrals/types";

/**
 * Referral / affiliate call-out.
 *
 * A growth loop worth its own section: the rate comes from the same constant
 * the program enforces, so the promise on the landing page can't drift from
 * what a partner actually earns.
 */
export function ReferralBand({ isAuthed }: { isAuthed: boolean }) {
  const percent = Math.round(DEFAULT_COMMISSION_RATE * 100);

  return (
    <section id="referrals" className="scroll-mt-20 py-20">
      <div className="mx-auto max-w-6xl px-5">
        <Reveal>
          <div className="panel relative overflow-hidden rounded-2xl p-8 ring-1 ring-gold/20 sm:p-12">
            {/* Warm wash keyed to the gold accent, since this is the "earn" band. */}
            <div
              aria-hidden
              className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-gold/10 blur-3xl"
            />

            <div className="relative flex flex-col items-start gap-6 lg:flex-row lg:items-center">
              <span className="grid size-12 place-items-center rounded-xl bg-gold-soft text-gold ring-1 ring-inset ring-gold/25">
                <Gift className="size-6" />
              </span>

              <div className="max-w-xl">
                <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                  Get paid to share it
                </h2>
                <p className="mt-2 text-base text-ink-muted">
                  Earn <span className="font-semibold text-gold">{percent}%</span>{" "}
                  of every payment from the traders you refer — including their
                  renewals, for as long as they stay. Withdraw once you clear the
                  minimum.
                </p>
              </div>

              <div className="lg:ml-auto">
                <Button asChild variant="gold" size="lg">
                  <Link href={isAuthed ? "/referrals" : "/login"}>
                    Become a partner
                    <ArrowRight />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
