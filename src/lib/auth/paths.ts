/**
 * Validates a `?next=` redirect target.
 *
 * Without this check an attacker can send a victim to
 * `/login?next=https://evil.example` and we'd bounce them off-site carrying
 * the trust of our domain. Only same-origin absolute paths are allowed;
 * `//evil.example` is rejected because browsers read it as protocol-relative.
 */
export function safeNextPath(
  value: FormDataEntryValue | string | null | undefined,
  fallback = "/dashboard",
) {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//")) return fallback;
  if (value.startsWith("/\\")) return fallback;
  return value;
}
