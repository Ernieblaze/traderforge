import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { normalizeCode } from "@/lib/referrals/code";

// Re-exported for callers that already import them from here.
export {
  REFERRAL_COOKIE,
  REFERRAL_COOKIE_MAX_AGE,
} from "@/lib/referrals/constants";

/**
 * Attributes a newly signed-in user to a referral partner, if a valid code was
 * captured before they signed up.
 *
 * Runs under the service role from the auth callback, because a client must not
 * be able to assign itself to a partner (or forge someone else's attribution).
 * It is careful about three things:
 *
 *   - **First-touch, permanent.** `referrals.referred_user_id` is unique, so a
 *     second attempt for a user who already has a referrer is a no-op.
 *   - **No self-referral.** A partner can't earn off their own account.
 *   - **Only approved partners.** A pending or rejected code attributes nobody.
 *
 * Returns whether an attribution was written, so the caller can decide whether
 * to clear the cookie.
 */
export async function attributeReferral(
  userId: string,
  rawCode: string | undefined,
): Promise<boolean> {
  const code = rawCode ? normalizeCode(rawCode) : "";
  if (!code) return false;

  const supabase = createAdminClient();

  // Already attributed? Leave it — first touch wins, forever.
  const { data: existing } = await supabase
    .from("referrals")
    .select("id")
    .eq("referred_user_id", userId)
    .maybeSingle();
  if (existing) return false;

  // Resolve the code to an *approved* partner.
  const { data: partner, error } = await supabase
    .from("referral_partners")
    .select("id, user_id, status")
    .eq("code", code)
    .maybeSingle();

  if (error || !partner) return false;
  if (partner.status !== "approved") return false;
  // No crediting yourself.
  if (partner.user_id === userId) return false;

  const { error: insertError } = await supabase.from("referrals").insert({
    partner_id: partner.id,
    referred_user_id: userId,
    code,
  });

  if (insertError) {
    // A unique-violation here means a race attributed them first — that's fine,
    // the outcome we wanted still holds.
    console.error("[referrals] attribution insert", insertError);
    return false;
  }

  return true;
}
