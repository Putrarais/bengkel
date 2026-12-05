import type { SupabaseClient } from '@supabase/supabase-js';
import { RuntimeException, UnauthorizedException } from '../domain';
import type { Catatan, Montir, Penyimpanan } from './Penyimpanan';

const UKURAN_HALAMAN = 1000; // batas baris per permintaan PostgREST

/** Penyimpanan di database Supabase. Hak akses dijaga oleh RLS di database. */
export class SupabasePenyimpanan implements Penyimpanan {
  constructor(private readonly klien: SupabaseClient) {}

  private async sudahLogin(): Promise<boolean> {
    const { data } = await this.klien.auth.getSession();
    return !!data.session;
  }

  private galat(pesan: string, error: { code?: string; message: string }): Error {
    return error.code === '42501'
      ? new UnauthorizedException('Peran Anda tidak diizinkan melakukan aksi ini.')
      : new RuntimeException(`${pesan}: ${error.message}`);
  }

  async bacaEntri(): Promise<Catatan[]> {
    // Tanpa login (halaman pelanggan) hanya data antrean yang disamarkan.
    if (!(await this.sudahLogin())) {
      const { data, error } = await this.klien.rpc('entri_publik');
      if (error) throw this.galat('Gagal membaca antrean', error);
      return (data ?? []) as Catatan[];
    }
    const hasil: Catatan[] = [];
    for (let dari = 0; ; dari += UKURAN_HALAMAN) {
      const { data, error } = await this.klien.from('entri').select('data').order('id').range(dari, dari + UKURAN_HALAMAN - 1);
      if (error) throw this.galat('Gagal membaca data', error);
      hasil.push(...data.map(baris => baris.data as Catatan));
      if (data.length < UKURAN_HALAMAN) return hasil;
    }
  }

  async tambahEntri(catatan: Catatan): Promise<void> {
    const { error } = await this.klien.from('entri').insert({ data: catatan });
    if (error) throw this.galat('Data tidak dapat disimpan', error);
  }

  async bacaSelesai(): Promise<Record<string, boolean>> {
    const { data, error } = await this.klien.from('selesai').select('id');
    if (error) throw this.galat('Gagal membaca status servis', error);
    return Object.fromEntries(data.map(baris => [baris.id as string, true]));
  }

  async tandaiSelesai(id: string): Promise<void> {
    const { error } = await this.klien.from('selesai').upsert({ id }, { onConflict: 'id', ignoreDuplicates: true });
    if (error) throw this.galat('Status servis gagal disimpan', error);
  }

  async daftarMontir(): Promise<Montir[]> {
    if (!(await this.sudahLogin())) return [];
    const { data, error } = await this.klien.from('profiles').select('nama, telepon').eq('role', 'Montir').order('nama');
    if (error) throw this.galat('Gagal membaca daftar montir', error);
    return data as Montir[];
  }
}
