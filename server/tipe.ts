/** Tipe yang dipakai bersama oleh server (api) dan browser. Hanya tipe, tanpa logika. */
export type Peran = 'Admin' | 'Kasir' | 'Montir';
export type StatusWorkOrder = 'Proses' | 'Pending' | 'Selesai';

export interface SesiDto { id: string; username: string; nama: string; peran: Peran }
export interface PelangganDto { id: number; nama: string; telepon: string; jenis: 'Motor' | 'Mobil'; merek: string; spek: string; plat: string }
export interface LayananDto { id: number; nama: string; jenis: 'Motor' | 'Mobil' | 'Semua'; kategori: 'Jasa' | 'Sparepart'; harga: number }
export interface MontirDto { id: string; nama: string; telepon: string; aktif: number }
export interface TugasDto { id: string; kode: string; plat: string; jenis: string; montir: string; layanan: string; status: string; selesai: boolean }
export interface ItemNota { nama: string; kategori: string; harga: number }
export interface Transaksi {
  id: string; name: string; plate: string; service: string; mechanic: string;
  date: string; price: number | null; status: string; items: ItemNota[];
}

export interface PermintaanApi { aksi: string; data?: Record<string, unknown>; token?: string }
export type ResponApi =
  | { status: number; body: { ok: true; data: unknown } }
  | { status: number; body: { ok: false; pesan: string; kode: number } };
