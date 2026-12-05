import { InvalidArgumentException } from './errors.js';
import { wajibIsi } from './validasi.js';

/**
 * «Abstract» Orang — induk dari Pelanggan dan Mekanik.
 * Atribut dibuat protected (#) sehingga hanya bisa diakses subkelas;
 * pihak luar memakai getter.
 */
export abstract class Orang {
  protected nama: string;
  protected telepon: string;

  protected constructor(nama: string, telepon = '') {
    this.nama = wajibIsi(nama, 'Nama');
    const noTelepon = telepon.trim();
    if (noTelepon && !/^\+?[0-9\s()-]{5,20}$/.test(noTelepon)) {
      throw new InvalidArgumentException('No. telepon tidak valid.');
    }
    this.telepon = noTelepon;
  }

  getNama(): string { return this.nama; }
  getTelepon(): string { return this.telepon; }

  /** Setiap subkelas menjelaskan dirinya sendiri (polimorfisme). */
  abstract info(): string;
}
