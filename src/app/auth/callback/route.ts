import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/auth/paths";
import {
  REFERRAL_COOKIE,
  attributeReferral,
} from "@/lib/referrals/attribution";

/**
 * OAuth landing route.
 *
 * Google redirects here with `?code=`; we trade it for a session, which the
 * Supabase client writes as cookies onto the outgoing response. Add this exact
 * URL to Supabase → Authentication → URL Configuration → Redirect URLs.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"));

  // The user hit "Cancel" on Google's consent screen, or Supabase rejected it.
  const oauthError =
    searchParams.get("error_description") ?? searchParams.get("error");
  if (oauthError) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(oauthError)}`,
    );
  }

  if (!code) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent("Missing authorization code.")}`,
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(error.message)}`,
    );
  }

  // Behind a proxy the public host differs from the internal one; prefer it so
  // the session cookie is set on the domain the user is actually browsing.
  const forwardedHost = request.headers.get("x-forwarded-host");
  const base =
    process.env.NODE_ENV === "development" || !forwardedHost
      ? origin
      : `https://${forwardedHost}`;

  const response = NextResponse.redirect(`${base}${next}`);

  // Referral attribution. A `?ref=CODE` visit earlier dropped a cookie; this is
  // the first moment we have both the code and a confirmed user id. It's
  // first-touch and permanent, so running it on every sign-in is harmless —
  // an already-attributed user is a no-op. Best-effort: a failure here must
  // never block the login redirect.
  const refCode = request.cookies.get(REFERRAL_COOKIE)?.value;
  if (refCode && data.user) {
    try {
      await attributeReferral(data.user.id, refCode);
    } catch (attributionError) {
      console.error("[auth callback] referral attribution", attributionError);
    }
    // Clear it regardless — the attribution decision is now made.
    response.cookies.set(REFERRAL_COOKIE, "", { maxAge: 0, path: "/" });
  }

  return response;
}
