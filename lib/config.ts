/** Both public Supabase values switch on accounts; anything less means local demo mode. */
export function supabaseConfig(): { url: string; anonKey: string } | null {
  // Written out in full so Next.js can inline them into the browser bundle.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && anonKey ? { url, anonKey } : null;
}
