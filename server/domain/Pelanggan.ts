import type { Kendaraan } from './Kendaraan.js';
import { Orang } from './Orang.js';

/** Pelanggan mewarisi Orang dan memiliki satu Kendaraan (agregasi). */
export class Pelanggan extends Orang {
  private kendaraan: Kendaraan;

  constructor(nama: string, telepon: string, kendaraan: Kendaraan) {
    super(nama, telepon);
    this.kendaraan = kendaraan;
  }

  getKendaraan(): Kendaraan { return this.kendaraan; }

  info(): string {
    const kontak = this.telepon ? ` (${this.telepon})` : '';
    return `${this.nama}${kontak} — ${this.kendaraan.infoKendaraan()}`;
  }
}
