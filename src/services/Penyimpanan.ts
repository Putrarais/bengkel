/** Satu catatan formulir (pelanggan, jenis servis, atau work order). */
export type Catatan = Record<string, string>;

export interface Montir { nama: string; telepon: string }

/**
 * Abstraksi penyimpanan: BengkelService hanya bergantung pada interface ini,
 * sehingga database bisa diganti tanpa menyentuh domain maupun UI.
 */
export interface Penyimpanan {
  bacaEntri(): Promise<Catatan[]>;
  tambahEntri(catatan: Catatan): Promise<void>;
  bacaSelesai(): Promise<Record<string, boolean>>;
  tandaiSelesai(id: string): Promise<void>;
  daftarMontir(): Promise<Montir[]>;
}
