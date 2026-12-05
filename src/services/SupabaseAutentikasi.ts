import type { SupabaseClient } from '@supabase/supabase-js';
import { InvalidArgumentException, RuntimeException, UnauthorizedException } from '../domain';
import type { Autentikasi, DataAkun, Peran, Sesi } from './Autentikasi';

/** Supabase Auth memakai email, jadi username dipetakan ke `<username>@bengkel.app`. */
export const emailDariUsername = (username: string) => `${username.trim().toLowerCase()}@bengkel.app`;

export class SupabaseAutentikasi implements Autentikasi {
  constructor(private readonly klien: SupabaseClient) {}

  async masuk(username: string, password: string): Promise<Sesi> {
    const { data, error } = await this.klien.auth.signInWithPassword({ email: emailDariUsername(username), password });
    if (error || !data.user) throw new UnauthorizedException('Username atau password salah.');
    const sesi = await this.muatSesi(data.user.id);
    if (!sesi) {
      await this.klien.auth.signOut();
      throw new UnauthorizedException('Akun ini belum terdaftar sebagai petugas.');
    }
    return sesi;
  }

  async keluar(): Promise<void> {
    await this.klien.auth.signOut();
  }

  async sesiSaatIni(): Promise<Sesi | null> {
    const { data } = await this.klien.auth.getSession();
    return data.session ? this.muatSesi(data.session.user.id) : null;
  }

  async buatAkun(akun: DataAkun): Promise<void> {
    const { error } = await this.klien.rpc('buat_petugas', {
      p_username: akun.username, p_password: akun.password, p_nama: akun.nama,
      p_telepon: akun.telepon, p_umur: akun.umur, p_role: akun.peran,
    });
    if (!error) return;
    if (error.code === '42501') throw new UnauthorizedException(error.message);
    if (error.code === 'P0001') throw new InvalidArgumentException(error.message);
    throw new RuntimeException(`Gagal membuat akun: ${error.message}`);
  }

  private async muatSesi(id: string): Promise<Sesi | null> {
    const { data, error } = await this.klien.from('profiles').select('username, nama, role').eq('id', id).maybeSingle();
    if (error || !data) return null;
    return { username: data.username as string, nama: data.nama as string, peran: data.role as Peran };
  }
}
