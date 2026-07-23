"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/auth/paths";

/**
 * Server Actions for authentication.
 *
 * `redirect()` works by throwing, so it must never sit inside a `try` block —
 * the catch would swallow the control-flow signal and the navigation would
 * silently not happen.
 */

/** Where the browser lands after Supabase hands back an OAuth code. */
async function callbackOrigin() {
  const h = await headers();
  // `x-forwarded-host` is what the user actually typed behind a proxy/CDN.
  const forwardedHost = h.get("x-forwarded-host");
  const forwardedProto = h.get("x-forwarded-proto") ?? "https";

  if (forwardedHost) return `${forwardedProto}://${forwardedHost}`;
  return h.get("origin") ?? process.env.NEXT_PUBLIC_SITE_URL!;
}

export async function signInWithGoogle(formData: FormData) {
  const next = safeNextPath(formData.get("next"));
  const supabase = await createClient();
  const origin = await callbackOrigin();

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
      queryParams: {
        // Ask for a refresh token and let returning users pick an account.
        access_type: "offline",
        prompt: "select_account",
      },
    },
  });

  if (error || !data.url) {
    redirect(
      `/login?error=${encodeURIComponent(error?.message ?? "Could not reach Google.")}`,
    );
  }

  // Supabase returns Google's consent URL; hand the browser over to it.
  redirect(data.url);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
