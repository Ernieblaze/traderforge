import "server-only";

import { notFound } from "next/navigation";
import { getAppUser, type AppUser } from "@/lib/auth/user";

/**
 * Admin authorization.
 *
 * This is defence in depth, not the primary control — the database's
 * `is_admin()` RLS policies are what actually protect the data. This guard
 * exists so a non-admin never renders the admin UI or triggers an admin
 * action, and so the failure is a clean 404 rather than a page of empty
 * tables.
 *
 * `notFound()` rather than a redirect or a 403 on purpose: a 403 confirms the
 * route exists, which tells someone probing that there is something here worth
 * getting access to.
 */
export async function requireAdmin(): Promise<AppUser> {
  const user = await getAppUser();
  if (!user?.isAdmin) notFound();
  return user;
}

/** Non-throwing variant, for conditionally showing admin affordances. */
export async function isAdminUser(): Promise<boolean> {
  const user = await getAppUser();
  return Boolean(user?.isAdmin);
}
