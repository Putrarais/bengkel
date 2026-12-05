import { InvalidArgumentException } from './errors.js';
import { wajibIsi } from './validasi.js';

export type JenisKendaraan = 'Motor' | 'Mobil';

/**
 * «Abstract» Kendaraan — dipakai Pelanggan (agregasi).
 * Motor dan Mobil mewarisi kelas ini (Extends).
 */
export abstract class Kendaraan {
  protected platNomor: string;
  protected jenisKendaraan: JenisKendaraan;
  protected merek: string;
  protected spek: string;

  protected constructor(jenis: JenisKendaraan, platNomor: string, merek = '', spek = '') {
    this.jenisKendaraan = jenis;
    this.platNomor = wajibIsi(platNomor, 'Plat nomor');
    this.merek = merek.trim();
    this.spek = spek.trim();
  }

  /** Factory: memilih subkelas yang tepat berdasarkan jenis kendaraan. */
  static dari(jenis: string, platNomor: string, merek = '', spek = ''): Kendaraan {
    switch (jenis) {
      case 'Motor': return new Motor(platNomor, merek, spek);
      case 'Mobil': return new Mobil(platNomor, merek, spek);
      default: throw new InvalidArgumentException(`Jenis kendaraan "${jenis}" tidak dikenal.`);
    }
  }

  static normalisasiPlat(plat: string): string {
    return plat.toUpperCase().replace(/\s/g, '');
  }

  getPlatNomor(): string { return this.platNomor; }
  getJenis(): JenisKendaraan { return this.jenisKendaraan; }
  getMerek(): string { return this.merek; }
  getSpek(): string { return this.spek; }

  samaDenganPlat(plat: string): boolean {
    return Kendaraan.normalisasiPlat(this.platNomor) === Kendaraan.normalisasiPlat(plat);
  }

  /** Jenis layanan (di katalog) yang boleh dikerjakan untuk kendaraan ini. */
  protected abstract layananDidukung(): string[];

  bisaDilayani(jenisLayanan: string): boolean {
    return this.layananDidukung().includes(jenisLayanan);
  }

  abstract infoKendaraan(): string;
}

export class Motor extends Kendaraan {
  constructor(platNomor: string, merek = '', spek = '') {
    super('Motor', platNomor, merek, spek);
  }
  protected layananDidukung(): string[] { return ['Motor', 'Semua']; }
  infoKendaraan(): string {
    return ['Motor', this.merek, this.spek, this.platNomor].filter(Boolean).join(' · ');
  }
}

export class Mobil extends Kendaraan {
  constructor(platNomor: string, merek = '', spek = '') {
    super('Mobil', platNomor, merek, spek);
  }
  protected layananDidukung(): string[] { return ['Mobil', 'Semua']; }
  infoKendaraan(): string {
    return ['Mobil', this.merek, this.spek, this.platNomor].filter(Boolean).join(' · ');
  }
}
