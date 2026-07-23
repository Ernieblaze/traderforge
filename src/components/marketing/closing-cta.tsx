import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/ui/motion";
import { Button } from "@/components/ui/button";
import { Aurora } from "@/components/marketing/aurora";

/** Final conversion section — one clear ask, over the same living backdrop. */
export function ClosingCta({ isAuthed }: { isAuthed: boolean }) {
  return (
    <section className="relative overflow-hidden py-28">
      <Aurora variant="soft" />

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
