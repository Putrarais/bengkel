import { InvalidArgumentException } from './errors.js';
import { Kendaraan } from './Kendaraan.js';
import type { Mekanik } from './Mekanik.js';
import type { TugasServis } from './TugasServis.js';
import { wajibIsi } from './validasi.js';

/** Bengkel memiliki banyak Mekanik (komposisi). */
export class Bengkel {
  private nama: string;
  private listMekanik: Mekanik[] = [];

  constructor(nama: string) {
    this.nama = wajibIsi(nama, 'Nama bengkel');
  }

  getNama(): string { return this.nama; }
  getListMekanik(): readonly Mekanik[] { return this.listMekanik; }
  namaMekanik(): string[] { return this.listMekanik.map(m => m.getNama()); }

  tambahMekanik(mekanik: Mekanik): void {
    if (this.cariMekanik(mekanik.getNama())) {
      throw new InvalidArgumentException(`Mekanik "${mekanik.getNama()}" sudah terdaftar.`);
    }
    this.listMekanik.push(mekanik);
  }

  cariMekanik(nama: string): Mekanik | undefined {
    const kunci = nama.trim().toLowerCase();
    return this.listMekanik.find(m => m.getNama().toLowerCase() === kunci);
  }

  /** Semua tugas dari semua mekanik, urut sesuai waktu masuk. */
  semuaTugas(): TugasServis[] {
    return this.listMekanik.flatMap(m => [...m.getListTugas()]).sort((a, b) => a.urutan - b.urutan);
  }

  tugasAktif(): TugasServis[] {
    return this.semuaTugas().filter(tugas => !tugas.selesai);
  }

  cariTugasTerakhirByPlat(plat: string): TugasServis | undefined {
    return this.semuaTugas().reverse().find(
      tugas => Kendaraan.normalisasiPlat(tugas.plat) === Kendaraan.normalisasiPlat(plat),
    );
  }

  statusTugas(tugas: TugasServis): string {
    return this.cariMekanik(tugas.namaMekanik)?.statusTugas(tugas) ?? 'Menunggu';
  }

  info(): string {
    return `${this.nama} — ${this.listMekanik.length} mekanik, ${this.tugasAktif().length} kendaraan aktif`;
  }
}
