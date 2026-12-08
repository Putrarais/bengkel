import type { Peran, StatusWorkOrder } from './tipe.js';

export interface PetugasRow { id: string; username: string; password_hash: string; nama: string; telepon: string; umur: number | null; role: Peran }
export interface PelangganRow { id: number; nama: string; telepon: string; jenis_kendaraan: 'Motor' | 'Mobil'; merek: string; spek: string; plat: string }
export interface LayananRow { id: number; nama: string; jenis_kendaraan: 'Motor' | 'Mobil' | 'Semua'; kategori: 'Jasa' | 'Sparepart'; harga: number }
export interface ItemRincian { nama: string; kategori: string; harga: number }
export interface WorkOrderRow {
  id: number; status: StatusWorkOrder; total: number; rincian: ItemRincian[]; dibuat: string; selesai_pada: string | null;
  pelanggan: PelangganRow; petugas: { id: string; nama: string };
}

export interface PetugasBaru { username: string; password_hash: string; nama: string; telepon: string; umur: number; role: Peran }
export interface PelangganBaru { nama: string; telepon: string; jenis_kendaraan: string; merek: string; spek: string; plat: string; plat_norm: string }
export interface LayananBaru { nama: string; jenis_kendaraan: string; kategori: string; harga: number }
export interface WorkOrderBaru { pelanggan_id: number; petugas_id: string; status: StatusWorkOrder; total: number; rincian: ItemRincian[] }

/** Abstraksi akses data. BengkelApi hanya mengenal interface ini. */
export interface Repositori {
  cariPetugasByUsername(username: string): Promise<PetugasRow | null>;
  cariPetugasById(id: string): Promise<PetugasRow | null>;
  daftarMontir(): Promise<PetugasRow[]>;
  tambahPetugas(baris: PetugasBaru): Promise<void>;
  daftarPelanggan(): Promise<PelangganRow[]>;
  cariPelanggan(id: number): Promise<PelangganRow | null>;
  tambahPelanggan(baris: PelangganBaru): Promise<PelangganRow>;
  hapusPelanggan(id: number): Promise<void>;
  daftarLayanan(): Promise<LayananRow[]>;
  tambahLayanan(baris: LayananBaru): Promise<LayananRow>;
  /** Work order terbaru (paling banyak `batas`), diurutkan naik menurut id. */
  daftarWorkOrder(batas: number): Promise<WorkOrderRow[]>;
  cariWorkOrder(id: number): Promise<WorkOrderRow | null>;
  tambahWorkOrder(baris: WorkOrderBaru): Promise<{ id: number; dibuat: string }>;
  ubahStatusWorkOrder(id: number, status: StatusWorkOrder, selesaiPada?: string): Promise<void>;
  hapusWorkOrder(id: number): Promise<void>;
}
