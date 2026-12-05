/** Kesalahan dari server (atau jaringan) lengkap dengan kode HTTP. */
export class ApiError extends Error {
  constructor(message: string, readonly kode: number) {
    super(message);
    this.name = 'ApiError';
  }
}

export function pesanDariError(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Terjadi kesalahan tak terduga. Coba lagi.';
}

const KUNCI_TOKEN = 'bengkel-token';

/** Menyembunyikan detail fetch: semua permintaan berupa JSON ke satu endpoint /api. */
export class ApiClient {
  constructor(private readonly alamat = '/api') {}

  adaToken(): boolean { return !!this.token(); }
  simpanToken(token: string): void { try { localStorage.setItem(KUNCI_TOKEN, token); } catch { /* abaikan */ } }
  hapusToken(): void { try { localStorage.removeItem(KUNCI_TOKEN); } catch { /* abaikan */ } }
  private token(): string | null { try { return localStorage.getItem(KUNCI_TOKEN); } catch { return null; } }

  async panggil<T>(aksi: string, data: object = {}): Promise<T> {
    const token = this.token();
    let respon: Response;
    try {
      respon = await fetch(this.alamat, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ aksi, data }),
      });
    } catch {
      throw new ApiError('Tidak dapat terhubung ke server.', 0);
    }
    let isi: { ok: boolean; data?: T; pesan?: string; kode?: number };
    try { isi = await respon.json(); } catch {
      throw new ApiError('Server tidak merespons dengan benar. Pastikan API sudah berjalan.', respon.status);
    }
    if (!isi.ok) {
      if (respon.status === 401 && token) this.hapusToken(); // sesi berakhir
      throw new ApiError(isi.pesan ?? 'Permintaan gagal.', isi.kode ?? respon.status);
    }
    return isi.data as T;
  }
}
