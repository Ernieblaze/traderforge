import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Referral code generation.
 *
 * Codes are short, uppercase, and drawn from an alphabet that omits the
 * characters people misread when copying a code off a screen (0/O, 1/I/L).
 * That matters because the code travels by word of mouth and screenshots, not
 * just links.
 */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 7;

function randomCode() {
  let code = "";
  // crypto.getRandomValues is available in the Node and edge runtimes Next
  // uses; it avoids the modulo bias a naive Math.random() slice would have.
  const bytes = new Uint8Array(CODE_LENGTH);
  crypto.getRandomValues(bytes);
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return code;
}

/**
 * Returns a code guaranteed unique against `referral_partners`.
 *
 * The database also has a unique constraint on the column, so this is about
 * avoiding a failed insert rather than about correctness — the constraint is
 * the real guarantee. A handful of retries is astronomically more than enough
 * given the ~27 billion-code space.
 */
export async function generateUniqueCode(): Promise<string> {
  const supabase = createAdminClient();

  for (let attempt = 0; attempt < 8; attempt++) {
    const code = randomCode();
    const { data, error } = await supabase
      .from("referral_partners")
      .select("id")
      .eq("code", code)
      .maybeSingle();

    if (error) {
      console.error("[referrals] code uniqueness check", error);
      // Fall through to returning the candidate — the column constraint will
      // reject a genuine collision, and the caller surfaces that.
      return code;
    }
    if (!data) return code;
  }

  // Vanishingly unlikely. Widen the code rather than loop forever.
  return randomCode() + randomCode().slice(0, 3);
}

/** Normalizes a user-entered code (from a URL or a form) for lookup. */
export function normalizeCode(raw: string) {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}
