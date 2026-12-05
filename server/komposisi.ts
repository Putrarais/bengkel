import { BengkelApi } from './BengkelApi.js';
import { Keamanan } from './Keamanan.js';
import { SupabaseRepositori } from './SupabaseRepositori.js';
import { SupabaseRest } from './SupabaseRest.js';

let tunggal: BengkelApi | undefined;

/** Composition root server: menyusun SupabaseRest -> Repositori -> BengkelApi. */
export function susunApi(): BengkelApi {
  if (tunggal) return tunggal;
  const { SUPABASE_URL, SUPABASE_SERVICE_KEY, AUTH_SECRET } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY || !AUTH_SECRET) throw new Error('Variabel lingkungan server belum lengkap.');
  tunggal = new BengkelApi(new SupabaseRepositori(new SupabaseRest(SUPABASE_URL, SUPABASE_SERVICE_KEY)), new Keamanan(AUTH_SECRET));
  return tunggal;
}
