import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/**
 * Runs before every rendered route.
 *
 * Next 16 renamed the `middleware` convention to `proxy` — the file must sit
 * beside `app/` (here: `src/proxy.ts`) and export a function named `proxy`.
 *
 * Responsibilities:
 *  1. Refresh the Supabase auth session so Server Components see a live token.
 *  2. Bounce signed-out visitors away from protected routes.
 */
export async function proxy(request: NextRequest) {
  // Must be mutated (not recreated) so refreshed cookies survive to the client.
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Before `.env.local` is filled in, let every route through rather than
  // crashing on every request — the UI still renders with placeholder data.
  if (!url || !anonKey) return response;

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
    return NextResponse.redirect(login);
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
