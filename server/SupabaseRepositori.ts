import { ConflictException } from './domain/index.js';
import type {
  LayananBaru, LayananRow, PelangganBaru, PelangganRow, PetugasBaru, PetugasRow, Repositori, WorkOrderBaru, WorkOrderRow,
} from './Repositori.js';
import type { SupabaseRest } from './SupabaseRest.js';
import type { StatusWorkOrder } from './tipe.js';

const PILIH_WO = '*,pelanggan(*),petugas(id,nama)';

/** Repositori berbasis Supabase: menerjemahkan operasi bisnis ke permintaan PostgREST. */
export class SupabaseRepositori implements Repositori {
  constructor(private readonly rest: SupabaseRest) {}

  async cariPetugasByUsername(username: string) {
    return (await this.rest.pilih<PetugasRow>('petugas', { select: '*', username: `eq.${username}`, limit: '1' }))[0] ?? null;
  }

  async cariPetugasById(id: string) {
    return (await this.rest.pilih<PetugasRow>('petugas', { select: '*', id: `eq.${id}`, limit: '1' }))[0] ?? null;
  }

  daftarMontir() {
    return this.rest.pilih<PetugasRow>('petugas', { select: '*', role: 'eq.Montir', order: 'nama.asc' });
  }

  async tambahPetugas(baris: PetugasBaru): Promise<void> {
    try { await this.rest.sisip('petugas', baris); } catch (error) {
      if (error instanceof ConflictException) throw new ConflictException('Username atau nama montir sudah dipakai.');
      throw error;
    }
  }

  daftarPelanggan() {
    return this.rest.pilih<PelangganRow>('pelanggan', { select: '*', order: 'id.asc', limit: '1000' });
  }

  async cariPelanggan(id: number) {
    return (await this.rest.pilih<PelangganRow>('pelanggan', { select: '*', id: `eq.${id}`, limit: '1' }))[0] ?? null;
  }

  async tambahPelanggan(baris: PelangganBaru): Promise<PelangganRow> {
    try { return await this.rest.sisip<PelangganRow>('pelanggan', baris); } catch (error) {
      if (error instanceof ConflictException) throw new ConflictException('Plat nomor sudah terdaftar.');
      throw error;
    }
  }

  async hapusPelanggan(id: number): Promise<void> {
    await this.rest.hapus('pelanggan', { id: `eq.${id}` });
  }

  daftarLayanan() {
    return this.rest.pilih<LayananRow>('layanan', { select: '*', order: 'id.asc', limit: '1000' });
  }

  tambahLayanan(baris: LayananBaru) {
    return this.rest.sisip<LayananRow>('layanan', baris);
  }

  async daftarWorkOrder(batas: number): Promise<WorkOrderRow[]> {
    const baris = await this.rest.pilih<WorkOrderRow>('work_order', { select: PILIH_WO, order: 'id.desc', limit: String(batas) });
    return baris.reverse();
  }

  async cariWorkOrder(id: number) {
    return (await this.rest.pilih<WorkOrderRow>('work_order', { select: PILIH_WO, id: `eq.${id}`, limit: '1' }))[0] ?? null;
  }

  async tambahWorkOrder(baris: WorkOrderBaru) {
    return this.rest.sisip<{ id: number; dibuat: string }>('work_order', baris);
  }

  async ubahStatusWorkOrder(id: number, status: StatusWorkOrder, selesaiPada?: string): Promise<void> {
    await this.rest.ubah('work_order', { id: `eq.${id}` }, { status, ...(selesaiPada ? { selesai_pada: selesaiPada } : {}) });
  }

  async hapusWorkOrder(id: number): Promise<void> {
    await this.rest.hapus('work_order', { id: `eq.${id}` });
  }
}
