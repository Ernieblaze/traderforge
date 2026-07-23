/**
 * Referral cookie constants.
 *
 * Kept in their own dependency-free module so the proxy (which runs on every
 * request and must stay lean) can import them without dragging in the Supabase
 * admin client that `attribution.ts` uses.
 */

/** Cookie a `?ref=CODE` visit drops, read at sign-up time. */
export const REFERRAL_COOKIE = "tf_ref";

/** 30-day attribution window. */
export const REFERRAL_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;
