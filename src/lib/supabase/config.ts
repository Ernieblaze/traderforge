/**
 * Whether Supabase credentials are present.
 *
 * The whole app is designed to render before `.env.local` exists so the UI can
 * be worked on without a backend — this flag lets auth surfaces say so
 * explicitly instead of failing with an opaque network error.
 */
export const isSupabaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);
