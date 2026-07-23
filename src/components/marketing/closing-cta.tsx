import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/ui/motion";
import { Button } from "@/components/ui/button";

/** Final conversion section — one clear ask, no distractions. */
export function ClosingCta({ isAuthed }: { isAuthed: boolean }) {
  return (
    <section className="relative overflow-hidden py-24">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <div className="absolute left-1/2 top-1/2 size-[36rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gain/10 blur-[130px]" />
      </div>

      <Reveal className="mx-auto max-w-2xl px-5 text-center">
        <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
          Start trading with discipline
        </h2>
        <p className="mx-auto mt-4 max-w-lg text-base text-ink-muted sm:text-lg">
          Keep an honest journal, size every position, and let the numbers show
          you where your edge really is. Free to start.
        </p>
        <div className="mt-8 flex justify-center">
          <Button asChild variant="primary" size="lg">
            <Link href={isAuthed ? "/dashboard" : "/login"}>
              {isAuthed ? "Go to Dashboard" : "Create your free account"}
              <ArrowRight />
            </Link>
          </Button>
        </div>
      </Reveal>
    </section>
  );
}
