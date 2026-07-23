import { createClient } from "@supabase/supabase-js";

/**
 * Service-role Supabase client. **Bypasses Row Level Security.**
 *
 * Only ever import this from server-only code that legitimately acts across
 * users — currently just the alert evaluator, which must read every user's
 * enabled rules and write events on their behalf. Importing it into anything
 * that runs in the browser would leak the service key.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      "Supabase admin client requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.",
    );
  }

  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
