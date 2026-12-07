/** Supabase config without importing the Supabase library (keeps the main bundle small). */
export const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
export const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** Accounts are available only when the Supabase URL and anon key are configured. */
export const authConfigured = Boolean(supabaseUrl && supabaseAnonKey);

/** Which sign-in providers the project has switched on (e.g. Google). */
export async function enabledProviders(): Promise<{ google: boolean }> {
  if (!supabaseUrl || !supabaseAnonKey) return { google: false };
  try {
    const r = await fetch(`${supabaseUrl}/auth/v1/settings`, { headers: { apikey: supabaseAnonKey } });
    const s = (await r.json()) as { external?: { google?: boolean } };
    return { google: Boolean(s.external?.google) };
  } catch {
    return { google: false };
  }
}

/** Where auth emails should send people back to. */
export const appUrl = (path: string) => `${window.location.origin}${path}`;
