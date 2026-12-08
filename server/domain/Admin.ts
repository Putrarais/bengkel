import { InvalidArgumentException } from './errors.js';
import { ItemServis } from './ItemServis.js';
import { Kasir } from './Kasir.js';
import { Mekanik } from './Mekanik.js';
import type { Orang } from './Orang.js';

/**
 * Admin mewarisi Kasir: semua yang boleh dilakukan Kasir, ditambah mengelola
 * katalog layanan dan mendaftarkan petugas (sesuai hak akses di BengkelApi).
 */
export class Admin extends Kasir {
  tambahLayanan(nama: string, jenisLayanan: string, kategori: string, harga: number): ItemServis {
    return new ItemServis(nama, jenisLayanan, kategori, harga);
  }

  /** Factory: peran menentukan subkelas Orang yang dibuat (polimorfisme). */
  daftarkanPetugas(peran: string, nama: string, telepon: string): Orang {
    switch (peran) {
      case 'Montir': return new Mekanik(nama, telepon);
      case 'Kasir': return new Kasir(nama, telepon);
      case 'Admin': return new Admin(nama, telepon);
      default: throw new InvalidArgumentException('Role petugas tidak valid.');
    }
  }

  info(): string {
    return `${this.nama} — Admin`;
  }
}
