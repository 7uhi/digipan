import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** False when the Supabase environment variables aren't set: the app then runs device-only. */
export const syncConfigured = Boolean(url && key);

let client: SupabaseClient | null = null;

/** The browser Supabase client, or null when sync isn't configured. */
export function getSupabase(): SupabaseClient | null {
  if (!syncConfigured) return null;
  client ??= createClient(url!, key!, {
    auth: {
      storageKey: 'digipan.auth',
      persistSession: true,
      autoRefreshToken: true,
      // Sign-in uses a code typed into the app, never a link back to it.
      detectSessionInUrl: false,
    },
  });
  return client;
}
