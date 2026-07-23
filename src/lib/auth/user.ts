import type { User } from "@supabase/supabase-js";
import { getCurrentUser } from "@/lib/supabase/server";

/** The subset of the Supabase user the UI actually renders. */
export type AppUser = {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  initials: string;
  isAdmin: boolean;
};

/**
 * Normalizes a Supabase user for display.
 *
 * Google puts the display name and photo in `user_metadata` under keys that
 * vary by provider (`full_name` vs `name`), so every fallback is checked here
 * once rather than at each call site.
 */
export function toAppUser(user: User): AppUser {
  const meta = user.user_metadata ?? {};
  const email = user.email ?? "";
  const name =
    (meta.full_name as string) ||
    (meta.name as string) ||
    email.split("@")[0] ||
    "Trader";

  return {
    id: user.id,
    email,
    name,
    avatarUrl: (meta.avatar_url as string) || (meta.picture as string) || null,
    initials: initialsOf(name),
    // Roles live in `app_metadata` — users cannot edit it, unlike user_metadata.
    isAdmin: user.app_metadata?.role === "admin",
  };
}

export async function getAppUser(): Promise<AppUser | null> {
  const user = await getCurrentUser();
  return user ? toAppUser(user) : null;
}

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() ?? "").join("") || "T";
}
