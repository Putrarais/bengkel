import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/** Klien Supabase dari variabel lingkungan; null bila belum dikonfigurasi. */
export function buatKlienSupabase(): SupabaseClient | null {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const kunci = import.meta.env.VITE_SUPABASE_ANON_KEY;
  return url && kunci ? createClient(url, kunci) : null;
}
