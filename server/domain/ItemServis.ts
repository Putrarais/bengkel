import { InvalidArgumentException } from './errors.js';
import type { Kendaraan } from './Kendaraan.js';
import { angkaTidakNegatif, wajibIsi } from './validasi.js';

export type KategoriServis = 'Jasa' | 'Sparepart';
export type JenisLayanan = 'Mobil' | 'Motor' | 'Semua';

/** Satu baris katalog "Jenis Servis" (jasa atau sparepart). */
export class ItemServis {
  private readonly nama: string;
  private readonly jenisLayanan: JenisLayanan;
  private readonly kategori: KategoriServis;
  private readonly harga: number;

  constructor(nama: string, jenisLayanan: string, kategori: string, harga: number) {
    this.nama = wajibIsi(nama, 'Nama servis');
    if (!['Mobil', 'Motor', 'Semua'].includes(jenisLayanan)) {
      throw new InvalidArgumentException('Jenis kendaraan servis tidak valid.');
    }
    if (!['Jasa', 'Sparepart'].includes(kategori)) {
      throw new InvalidArgumentException('Kategori servis harus Jasa atau Sparepart.');
    }
    this.jenisLayanan = jenisLayanan as JenisLayanan;
    this.kategori = kategori as KategoriServis;
    this.harga = angkaTidakNegatif(harga, 'Harga');
  }

  getNama(): string { return this.nama; }
  getJenisLayanan(): JenisLayanan { return this.jenisLayanan; }
  getKategori(): KategoriServis { return this.kategori; }
  getHarga(): number { return this.harga; }

  /** Polimorfisme: kendaraan sendiri yang menentukan layanan mana yang cocok. */
  cocokUntuk(kendaraan: Kendaraan): boolean {
    return kendaraan.bisaDilayani(this.jenisLayanan);
  }
}
