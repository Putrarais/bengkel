import { InvalidArgumentException, NotFoundException } from './errors.js';
import type { LayananServis } from './LayananServis.js';
import { Orang } from './Orang.js';
import type { OrderServis } from './OrderServis.js';
import type { Pelanggan } from './Pelanggan.js';
import { TugasServis } from './TugasServis.js';

/**
 * Mekanik mewarisi Orang dan merealisasikan LayananServis.
 * Antrean (listTugas) dikelola di sini: urutan, status, dan penyelesaian.
 */
export class Mekanik extends Orang implements LayananServis {
  private spesialisasi: string;
  private listTugas: TugasServis[] = [];

  constructor(nama: string, telepon = '', spesialisasi = 'Umum') {
    super(nama, telepon);
    this.spesialisasi = spesialisasi.trim() || 'Umum';
  }

  getSpesialisasi(): string { return this.spesialisasi; }
  getListTugas(): readonly TugasServis[] { return this.listTugas; }
  antreanAktif(): TugasServis[] { return this.listTugas.filter(tugas => !tugas.selesai); }

  kerjakanServis(pelanggan: Pelanggan, order: OrderServis): void {
    this.listTugas.push(new TugasServis(pelanggan, order, this.nama));
  }

  statusTugas(tugas: TugasServis): string {
    if (tugas.selesai) return 'Selesai';
    const posisi = this.antreanAktif().findIndex(item => item.id === tugas.id);
    return posisi === 0 ? 'Sedang diproses' : `Menunggu no. ${posisi}`;
  }

  /** Status ringkas untuk riwayat transaksi. */
  statusRingkas(tugas: TugasServis): string {
    if (tugas.selesai) return 'Selesai';
    return this.antreanAktif()[0]?.id === tugas.id ? 'Sedang diproses' : 'Menunggu';
  }

  /** Hanya tugas paling depan yang boleh diselesaikan. */
  selesaikanTugas(id: string): void {
    const tugas = this.listTugas.find(item => item.id === id);
    if (!tugas) throw new NotFoundException('Tugas servis tidak ditemukan.');
    if (tugas.selesai) throw new InvalidArgumentException('Tugas servis sudah selesai.');
    if (this.antreanAktif()[0]?.id !== id) {
      throw new InvalidArgumentException('Selesaikan kendaraan paling atas terlebih dahulu.');
    }
    tugas.tandaiSelesai();
  }

  /** Memulihkan status dari penyimpanan (tanpa pemeriksaan urutan). */
  pulihkanSelesai(id: string): void {
    this.listTugas.find(item => item.id === id)?.tandaiSelesai();
  }

  info(): string {
    return `${this.nama} — spesialisasi ${this.spesialisasi}, ${this.antreanAktif().length} antrean aktif`;
  }
}
