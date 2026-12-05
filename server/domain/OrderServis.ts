import { InvalidArgumentException } from './errors.js';
import type { ItemServis } from './ItemServis.js';
import type { Kendaraan } from './Kendaraan.js';

export interface MetaOrder {
  id: string;
  kode: string;
  dicatatPada: string;
  urutan: number;
}

/** Work order: kumpulan jasa/sparepart untuk satu kendaraan. Immutable. */
export class OrderServis {
  private constructor(
    private readonly meta: MetaOrder,
    private readonly ringkasan: string | undefined,
    private readonly harga: number | null,
    private readonly items: readonly ItemServis[],
  ) {}

  /** Order baru dari katalog — divalidasi terhadap kendaraan. */
  static baru(meta: MetaOrder, kendaraan: Kendaraan, items: ItemServis[]): OrderServis {
    if (!items.length) throw new InvalidArgumentException('Pilih minimal satu layanan.');
    if (items.some(item => !item.cocokUntuk(kendaraan))) {
      throw new InvalidArgumentException('Layanan tidak cocok dengan kendaraan.');
    }
    const total = items.reduce((sum, item) => sum + item.getHarga(), 0);
    return new OrderServis(meta, items.map(item => item.getNama()).join(' + '), total, [...items]);
  }

  /** Memulihkan order dari catatan tersimpan (atau data demo tanpa rincian). */
  static dariCatatan(meta: MetaOrder, ringkasan?: string, harga?: string): OrderServis {
    const angka = harga !== undefined && harga !== '' && Number.isFinite(Number(harga)) ? Number(harga) : null;
    return new OrderServis(meta, ringkasan, angka, []);
  }

  getId(): string { return this.meta.id; }
  getKode(): string { return this.meta.kode; }
  getDicatatPada(): string { return this.meta.dicatatPada; }
  getUrutan(): number { return this.meta.urutan; }
  getRingkasan(): string | undefined { return this.ringkasan; }
  getHarga(): number | null { return this.harga; }

  /** Rincian per item dalam JSON, disimpan di catatan agar harga tidak berubah. */
  rincianJson(): string {
    return JSON.stringify(this.items.map(item => ({
      nama: item.getNama(), kategori: item.getKategori(), harga: item.getHarga(),
    })));
  }
}
