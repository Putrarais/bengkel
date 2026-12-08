import { ConflictException, InvalidArgumentException, RuntimeException } from './domain/index.js';

type Fetcher = typeof fetch;

/**
 * Pembungkus akses HTTP ke PostgREST milik Supabase (lapisan data).
 * Memakai service key, sehingga HANYA boleh dijalankan di server.
 */
export class SupabaseRest {
  private readonly basis: string;

  constructor(url: string, private readonly kunci: string, private readonly fetcher: Fetcher = fetch) {
    this.basis = `${url.replace(/\/+$/, '')}/rest/v1`;
  }

  async pilih<T>(tabel: string, parameter: Record<string, string> = {}): Promise<T[]> {
    const respon = await this.kirim('GET', this.alamat(tabel, parameter));
    return (await respon.json()) as T[];
  }

  async sisip<T>(tabel: string, baris: object): Promise<T> {
    const respon = await this.kirim('POST', this.alamat(tabel), baris, 'return=representation');
    const hasil = (await respon.json()) as T[];
    return hasil[0];
  }

  async ubah(tabel: string, filter: Record<string, string>, nilai: object): Promise<void> {
    await this.kirim('PATCH', this.alamat(tabel, filter), nilai, 'return=minimal');
  }

  async hapus(tabel: string, filter: Record<string, string>): Promise<void> {
    await this.kirim('DELETE', this.alamat(tabel, filter), undefined, 'return=minimal');
  }

  private alamat(tabel: string, parameter: Record<string, string> = {}): string {
    const query = new URLSearchParams(parameter).toString();
    return `${this.basis}/${tabel}${query ? `?${query}` : ''}`;
  }

  private async kirim(metode: string, url: string, badan?: object, prefer?: string): Promise<Response> {
    let respon: Response;
    try {
      respon = await this.fetcher(url, {
        method: metode,
        headers: {
          apikey: this.kunci,
          Authorization: `Bearer ${this.kunci}`,
          'Content-Type': 'application/json',
          ...(prefer ? { Prefer: prefer } : {}),
        },
        body: badan === undefined ? undefined : JSON.stringify(badan),
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new RuntimeException('Basis data tidak dapat dihubungi.');
    }
    if (respon.ok) return respon;

    const galat = (await respon.json().catch(() => ({}))) as { code?: string; message?: string; details?: string };
    if (galat.code === '23505') throw new ConflictException('Data sudah ada (duplikat).');
    if (metode === 'DELETE' && galat.code === '23503') {
      throw new ConflictException('Data tidak dapat dihapus karena masih digunakan oleh work order.');
    }
    if (galat.code === '23503' || galat.code === '23514' || galat.code === '22P02' || galat.code === '23502') {
      throw new InvalidArgumentException('Data tidak memenuhi aturan basis data.');
    }
    console.error('Galat PostgREST:', respon.status, galat.code, galat.message, galat.details);
    throw new RuntimeException('Basis data gagal memproses permintaan.');
  }
}
