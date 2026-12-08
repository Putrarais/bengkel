import type { ItemServis } from './ItemServis.js';
import type { Kendaraan } from './Kendaraan.js';
import { Orang } from './Orang.js';
import { OrderServis, type MetaOrder } from './OrderServis.js';
import { Pelanggan } from './Pelanggan.js';

/** Kasir mewarisi Orang: mendaftarkan pelanggan dan membuat work order. */
export class Kasir extends Orang {
  constructor(nama: string, telepon = '') {
    super(nama, telepon);
  }

  daftarkanPelanggan(nama: string, telepon: string, kendaraan: Kendaraan): Pelanggan {
    return new Pelanggan(nama, telepon, kendaraan);
  }

  /** Memeriksa layanan cocok dengan kendaraan, lalu menghitung total dari harga item. */
  buatWorkOrder(pelanggan: Pelanggan, items: ItemServis[], meta: MetaOrder): OrderServis {
    return OrderServis.baru(meta, pelanggan.getKendaraan(), items);
  }

  info(): string {
    return `${this.nama} — Kasir`;
  }
}
