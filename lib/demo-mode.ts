/**
 * Demo mode switches on automatically when the Supabase settings are missing
 * or still placeholders, so the app can be clicked through with zero setup.
 */
export function isDemoMode(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  if (process.env.DEMO_MODE === "true") return true;
  if (!url || !key) return true;
  if (!/^https?:\/\/[^\s]+$/.test(url)) return true;
  return /your[-_]?project|placeholder|example|changeme|xxxx|<|>/i.test(url + key);
}

export const DEMO_PATH = "/demo/index.html";
