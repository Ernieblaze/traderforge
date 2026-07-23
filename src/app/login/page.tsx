import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, ShieldCheck, TrendingUp } from "lucide-react";
import { GoogleButton } from "@/components/auth/google-button";
import { signInWithGoogle } from "@/lib/auth/actions";
import { safeNextPath } from "@/lib/auth/paths";
import { getCurrentUser } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { ThemeToggle } from "@/components/theme-toggle";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

export default async function LoginPage({
  searchParams,
}: {
  // `searchParams` is a Promise in Next 16 — it must be awaited.
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const params = await searchParams;
  const next = safeNextPath(params.next);

  // Already signed in? Skip the form entirely.
  if (await getCurrentUser()) redirect(next);

  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden px-5 py-10">
      <AmbientGlow />

      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>

      <div className="relative w-full max-w-sm animate-fade-up">
        <Link href="/" className="mb-8 flex items-center justify-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-lg bg-gradient-to-br from-gain to-emerald-700 text-sm font-bold text-canvas shadow-lg shadow-gain/25">
            TF
          </span>
          <span className="text-lg font-semibold tracking-tight">
            Trader<span className="text-gold">Forge</span>
          </span>
        </Link>

        <div className="panel rounded-2xl p-7">
          <h1 className="text-center text-xl font-semibold tracking-tight">
            Welcome back
          </h1>
          <p className="mt-1.5 text-center text-sm text-ink-muted">
            Sign in to pick up where your positions left off.
          </p>

          {params.error && (
            <p
              role="alert"
              className="mt-5 flex items-start gap-2 rounded-lg bg-loss-soft px-3 py-2.5 text-xs text-loss ring-1 ring-inset ring-loss/25"
            >
              <AlertTriangle className="mt-px size-3.5 shrink-0" />
              {params.error}
            </p>
          )}

          {!isSupabaseConfigured && (
            <p
              role="status"
              className="mt-5 rounded-lg bg-warn/10 px-3 py-2.5 text-xs text-warn ring-1 ring-inset ring-warn/25"
            >
              Supabase isn&apos;t configured yet. Copy{" "}
              <code className="font-mono">.env.example</code> to{" "}
              <code className="font-mono">.env.local</code> and add your project
              keys.
            </p>
          )}

          <form action={signInWithGoogle} className="mt-6">
            <input type="hidden" name="next" value={next} />
            <GoogleButton disabled={!isSupabaseConfigured} />
          </form>

          <p className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-ink-faint">
            <ShieldCheck className="size-3.5" />
            We never see your Google password.
          </p>
        </div>

        <p className="mt-6 text-center text-xs text-ink-faint">
          By continuing you agree to our{" "}
          <Link href="/terms" className="text-ink-muted underline-offset-4 hover:underline">
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="text-ink-muted underline-offset-4 hover:underline">
            Privacy Policy
          </Link>
          .
        </p>

        <p className="mt-8 flex items-center justify-center gap-1.5 text-[11px] text-ink-faint">
          <TrendingUp className="size-3.5 text-gain" />
          Trusted by traders in 40+ markets
        </p>
      </div>
    </main>
  );
}

/** Decorative backdrop — purely presentational, hidden from assistive tech. */
function AmbientGlow() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div className="absolute -top-32 left-1/2 size-[36rem] -translate-x-1/2 rounded-full bg-gain/10 blur-[120px]" />
      <div className="absolute -bottom-40 right-0 size-[28rem] rounded-full bg-gold/8 blur-[120px]" />
    </div>
  );
}
