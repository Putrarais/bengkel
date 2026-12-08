import type { LayananDto, MontirDto, PelangganDto, Peran, SesiDto, TugasDto, Transaksi } from '../../server/tipe';
import { ApiClient, ApiError } from './ApiClient';

export interface DataMuat {
  pelanggan: PelangganDto[]; layanan: LayananDto[]; montir: MontirDto[]; transaksi: Transaksi[]; tugas: TugasDto[];
}
export const dataKosong: DataMuat = { pelanggan: [], layanan: [], montir: [], transaksi: [], tugas: [] };

/** Kelas layanan untuk antarmuka: satu metode per aksi API. */
export class LayananBengkel {
  constructor(private readonly api: ApiClient) {}

  async login(username: string, password: string): Promise<SesiDto> {
    if (!username.trim() || !password) throw new ApiError('Username dan password wajib diisi.', 422);
    const hasil = await this.api.panggil<{ token: string; sesi: SesiDto }>('login', { username, password });
    this.api.simpanToken(hasil.token);
    return hasil.sesi;
  }

  logout(): void { this.api.hapusToken(); }

  /** Memulihkan sesi dari token tersimpan; null bila tidak ada / sudah berakhir. */
  async pulihkanSesi(): Promise<SesiDto | null> {
    if (!this.api.adaToken()) return null;
    try { return await this.api.panggil<SesiDto>('sesi'); } catch (error) {
      if (error instanceof ApiError && error.kode === 0) throw error;
      this.api.hapusToken();
      return null;
    }
  }

  tambahPetugas(data: { username: string; password: string; nama: string; umur: number; telepon: string; peran: string }) {
    return this.api.panggil('tambahPetugas', data);
  }
  tambahPelanggan(data: { nama: string; telepon: string; jenis: string; merek: string; spek: string; plat: string }) {
    return this.api.panggil('tambahPelanggan', data);
  }
  tambahLayanan(data: { nama: string; jenis: string; kategori: string; harga: number }) {
    return this.api.panggil('tambahLayanan', data);
  }
  buatWorkOrder(pelangganId: number, montirId: string, layananIds: number[]) {
    return this.api.panggil<TugasDto>('buatWorkOrder', { pelangganId, montirId, layananIds });
  }
  hapusPelanggan(id: number) { return this.api.panggil<{ id: number }>('hapusPelanggan', { id }); }
  hapusWorkOrder(id: string | number) { return this.api.panggil<{ id: number; selanjutnya: string | null }>('hapusWorkOrder', { id }); }
  selesaikan(id: string) { return this.api.panggil('selesaikan', { id: Number(id) }); }
  cekPlat(plat: string) { return this.api.panggil<TugasDto | null>('cekPlat', { plat }); }

  /** Memuat data sesuai peran: admin/kasir (master + riwayat), montir (antrean), atau publik. */
  async muat(peran: Peran | null, publik: boolean): Promise<DataMuat> {
    if (peran === 'Admin' || peran === 'Kasir') {
      const [pelanggan, layanan, montir, transaksi] = await Promise.all([
        this.api.panggil<PelangganDto[]>('daftarPelanggan'), this.api.panggil<LayananDto[]>('daftarLayanan'),
        this.api.panggil<MontirDto[]>('daftarMontir'), this.api.panggil<Transaksi[]>('daftarWorkOrder'),
      ]);
      return { ...dataKosong, pelanggan, layanan, montir, transaksi };
    }
    if (peran === 'Montir') return { ...dataKosong, tugas: await this.api.panggil<TugasDto[]>('antreanSaya') };
    if (publik) return { ...dataKosong, tugas: await this.api.panggil<TugasDto[]>('statusPublik') };
    return dataKosong;
  }
}
