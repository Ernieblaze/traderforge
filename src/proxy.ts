import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import {
  REFERRAL_COOKIE,
  REFERRAL_COOKIE_MAX_AGE,
} from "@/lib/referrals/constants";

/**
 * Runs before every rendered route.
 *
 * Next 16 renamed the `middleware` convention to `proxy` — the file must sit
 * beside `app/` (here: `src/proxy.ts`) and export a function named `proxy`.
 *
 * Responsibilities:
 *  1. Capture a `?ref=CODE` affiliate code into a cookie for later attribution.
 *  2. Refresh the Supabase auth session so Server Components see a live token.
 *  3. Bounce signed-out visitors away from protected routes.
 */
export async function proxy(request: NextRequest) {
  // Must be mutated (not recreated) so refreshed cookies survive to the client.
  let response = NextResponse.next({ request });

  // A `?ref=CODE` on any landing URL should be remembered until the visitor
  // signs up. Computed once here and re-applied at each return point, because
  // the Supabase session refresh below can *recreate* `response` and drop any
  // cookie set on the old one. Only set when there isn't already a code — first
  // touch wins, matching the attribution logic.
  const refToSet =
    request.nextUrl.searchParams.get("ref") &&
    !request.cookies.get(REFERRAL_COOKIE)
      ? request.nextUrl.searchParams.get("ref")!.slice(0, 32)
      : null;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Before `.env.local` is filled in, let every route through rather than
  // crashing on every request — the UI still renders with placeholder data.
  if (!url || !anonKey) return withReferral(response, refToSet);

  const supabase = createServerClient(
    url,
    anonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  if (!user && !isPublicPath(pathname)) {
    const login = request.nextUrl.clone();
    login.pathname = "/login";
    login.searchParams.set("next", pathname);
    login.searchParams.delete("ref");
    return withReferral(NextResponse.redirect(login), refToSet);
  }

  return withReferral(response, refToSet);
}

/** Attaches the referral-capture cookie to a response, if one is pending. */
function withReferral(response: NextResponse, code: string | null) {
  if (code) {
    response.cookies.set(REFERRAL_COOKIE, code, {
      maxAge: REFERRAL_COOKIE_MAX_AGE,
      path: "/",
      httpOnly: true,
      sameSite: "lax",
    });
  }
  return response;
}

/**
 * Public routes. **Everything not listed here requires a session.**
 *
 * Deliberately an allowlist of *public* paths rather than a list of protected
 * ones. A protected-route list fails open: every new page is world-readable
 * until somebody remembers to add it, and that is exactly how `/risk` shipped
 * unauthenticated. This way a new page is private by default and making it
 * public is a conscious edit to this file.
 */
const PUBLIC_PREFIXES = [
  "/login",
  // OAuth callback — must be reachable while signed out, by definition.
  "/auth",
  // Both of these are machine endpoints that carry their own authentication:
  // the Paystack webhook verifies an HMAC signature, and the alert evaluator
  // requires a bearer token. Neither can use a browser session.
  "/api/webhooks",
  "/api/alerts",
];

function isPublicPath(pathname: string) {
  // Root only — it just redirects to /dashboard, which is itself protected.
  if (pathname === "/") return true;
  return PUBLIC_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

export const config = {
  // Skip static assets and image optimization so CSS/JS are never gated.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff2)$).*)",
  ],
};
