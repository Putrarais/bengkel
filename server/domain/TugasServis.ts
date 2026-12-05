import type { OrderServis } from './OrderServis.js';
import type { Pelanggan } from './Pelanggan.js';

/** Satu pekerjaan di antrean seorang Mekanik. */
export class TugasServis {
  private sudahSelesai = false;

  constructor(
    private readonly pelanggan: Pelanggan,
    private readonly order: OrderServis,
    private readonly mekanik: string,
  ) {}

  get id(): string { return this.order.getId(); }
  get kode(): string { return this.order.getKode(); }
  get urutan(): number { return this.order.getUrutan(); }
  get dicatatPada(): string { return this.order.getDicatatPada(); }
  get layanan(): string | undefined { return this.order.getRingkasan(); }
  get harga(): number | null { return this.order.getHarga(); }
  get namaMekanik(): string { return this.mekanik; }
  get namaPelanggan(): string { return this.pelanggan.getNama(); }
  get plat(): string { return this.pelanggan.getKendaraan().getPlatNomor(); }
  get jenisKendaraan(): string { return this.pelanggan.getKendaraan().getJenis(); }
  get selesai(): boolean { return this.sudahSelesai; }

  tandaiSelesai(): void { this.sudahSelesai = true; }
}
