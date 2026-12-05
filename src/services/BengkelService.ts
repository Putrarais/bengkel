import {
  AppException, Bengkel, InvalidArgumentException, ItemServis, Kendaraan, Mekanik, NotFoundException,
  OrderServis, Pelanggan, angkaTidakNegatif, wajibIsi,
} from '../domain';
import type { Autentikasi, Peran } from './Autentikasi';
import type { Catatan, Montir, Penyimpanan } from './Penyimpanan';

export type { Catatan };

export interface Transaksi {
  id: string; name: string; plate: string; service: string; mechanic: string;
  date: string; price: number | null; status: string;
}

export interface SnapshotBengkel {
  bengkel: Bengkel;
  katalog: ItemServis[];
  pelanggan: Pelanggan[];
  transaksi: Transaksi[];
  jumlahEntri: number;
}


/**
 * Penghubung antara UI, penyimpanan, dan objek domain.
 * Penyimpanan disuntikkan lewat constructor (Dependency Injection),
 * sehingga mudah diganti (mis. API/Supabase) atau diuji dengan versi palsu.
 */
export class BengkelService {
  constructor(private readonly penyimpanan: Penyimpanan, private readonly autentikasi: Autentikasi) {}

  // ---------- Membaca ----------

  async ambilSnapshot(): Promise<SnapshotBengkel> {
    const [entri, selesai, montir] = await Promise.all([
      this.penyimpanan.bacaEntri(), this.penyimpanan.bacaSelesai(), this.penyimpanan.daftarMontir(),
    ]);

    const bengkel = new Bengkel('Bengkel');
    this.isiMekanik(bengkel, montir);

    const dataPelanggan = entri.filter(e => e.section === 'Data Pelanggan');
    this.isiAntrean(bengkel, dataPelanggan);
    bengkel.semuaTugas().filter(t => selesai[t.id]).forEach(t => bengkel.cariMekanik(t.namaMekanik)?.pulihkanSelesai(t.id));

    return {
      bengkel,
      katalog: this.bacaKatalog(entri),
      pelanggan: this.bacaPelangganUnik(dataPelanggan),
      transaksi: this.bacaTransaksi(bengkel),
      jumlahEntri: entri.length,
    };
  }

  // ---------- Menulis ----------

  /** Validasi lewat objek domain, lalu simpan. Melempar AppException bila gagal. */
  async simpanFormulir(bagian: string, nilai: Catatan): Promise<void> {
    if (bagian === 'Data Petugas') { await this.buatPetugas(nilai); return; }
    const aman: Catatan = { ...nilai };
    delete aman.Password;
    switch (bagian) {
      case 'Data Pelanggan': await this.validasiPelanggan(aman); break;
      case 'Jenis Servis': this.buatItem(aman); break;
      default: throw new InvalidArgumentException('Formulir tidak dikenal.');
    }
    await this.penyimpanan.tambahEntri({ section: bagian, ...aman, savedAt: new Date().toISOString() });
  }

  async buatWorkOrder(pelanggan: Pelanggan, namaMekanik: string, items: ItemServis[]): Promise<void> {
    const { bengkel } = await this.ambilSnapshot();
    if (!bengkel.cariMekanik(namaMekanik)) throw new NotFoundException(`Montir "${namaMekanik}" tidak ditemukan.`);

    const sekarang = new Date().toISOString();
    const kendaraan = pelanggan.getKendaraan();
    // Order sementara hanya untuk validasi & menghitung rincian; id sebenarnya dibentuk saat data dimuat.
    const order = OrderServis.baru({ id: 'draft', kode: 'draft', dicatatPada: sekarang, urutan: 0 }, kendaraan, items);

    await this.penyimpanan.tambahEntri({
      'Nama lengkap': pelanggan.getNama(), 'No. telepon': pelanggan.getTelepon(),
      'Jenis kendaraan': kendaraan.getJenis(), 'Merek kendaraan': kendaraan.getMerek(),
      'Spek kendaraan': kendaraan.getSpek(), 'Plat kendaraan': kendaraan.getPlatNomor(),
      'Pilih montir': namaMekanik, 'Jenis servis': order.getRingkasan() ?? '',
      'Harga servis': String(order.getHarga() ?? 0), rincian: order.rincianJson(),
      source: 'work-order', section: 'Data Pelanggan', savedAt: sekarang,
    });
  }

  async selesaikanServis(id: string): Promise<void> {
    const { bengkel } = await this.ambilSnapshot();
    const tugas = bengkel.semuaTugas().find(t => t.id === id);
    const mekanik = tugas && bengkel.cariMekanik(tugas.namaMekanik);
    if (!tugas || !mekanik) throw new NotFoundException('Tugas servis tidak ditemukan.');
    mekanik.selesaikanTugas(id);
    await this.penyimpanan.tandaiSelesai(id);
  }

  // ---------- Internal ----------

  /** Data tersimpan yang rusak dilewati, bukan membuat seluruh aplikasi gagal. */
  private coba<T>(buat: () => T): T | undefined {
    try { return buat(); } catch (error) {
      if (error instanceof AppException) { console.warn('Data dilewati:', error.message); return undefined; }
      throw error;
    }
  }

  private buatPelanggan(c: Catatan): Pelanggan {
    return new Pelanggan(
      c['Nama lengkap'] || 'Pelanggan', c['No. telepon'] ?? '',
      Kendaraan.dari(c['Jenis kendaraan'], c['Plat kendaraan'] ?? '', c['Merek kendaraan'], c['Spek kendaraan']),
    );
  }

  private buatItem(c: Catatan): ItemServis {
    return new ItemServis(c['Nama servis'], c['Jenis kendaraan'], c['Kategori'], Number(c['Harga']));
  }

  /** Akun petugas dibuat di Supabase Auth (hanya Admin); password tidak pernah disimpan di tabel data. */
  private async buatPetugas(c: Catatan): Promise<void> {
    const username = wajibIsi(c['Username'], 'Username');
    const password = wajibIsi(c['Password'], 'Password');
    if (password.length < 6) throw new InvalidArgumentException('Password minimal 6 karakter.');
    const umur = angkaTidakNegatif(Number(c['Umur']), 'Umur');
    const peran = c['Role'] as Peran;
    if (!['Admin', 'Montir', 'Kasir'].includes(peran)) throw new InvalidArgumentException('Role petugas tidak valid.');
    const nama = wajibIsi(c['Nama lengkap'], 'Nama lengkap');
    new Mekanik(nama, c['No. telepon']); // memakai validasi Orang (nama & telepon)
    await this.autentikasi.buatAkun({ username, password, nama, telepon: (c['No. telepon'] ?? '').trim(), umur, peran });
  }

  private async validasiPelanggan(c: Catatan): Promise<void> {
    wajibIsi(c['Nama lengkap'], 'Nama lengkap');
    this.buatPelanggan(c);
    const { bengkel } = await this.ambilSnapshot();
    if (!bengkel.cariMekanik(c['Pilih montir'] ?? '')) throw new NotFoundException('Montir yang dipilih tidak ditemukan.');
  }

  private isiMekanik(bengkel: Bengkel, montir: Montir[]): void {
    montir.forEach(m => this.coba(() => bengkel.tambahMekanik(new Mekanik(m.nama, m.telepon))));
  }

  private isiAntrean(bengkel: Bengkel, dataPelanggan: Catatan[]): void {
    dataPelanggan.forEach((c, index) => {
      if (!c['Jenis servis']) return; // hanya pendaftaran pelanggan, belum ada work order
      this.coba(() => {
        const pelanggan = this.buatPelanggan(c);
        const namaMontir = c['Pilih montir'];
        if (!namaMontir) throw new InvalidArgumentException('Montir belum dipilih.');
        let mekanik = bengkel.cariMekanik(namaMontir);
        if (!mekanik) { mekanik = new Mekanik(namaMontir); bengkel.tambahMekanik(mekanik); }
        const meta = {
          id: `customer-${c.savedAt}-${index}`, kode: `TRX-${String(index + 1).padStart(4, '0')}`,
          dicatatPada: c.savedAt || '', urutan: 100 + index,
        };
        mekanik.kerjakanServis(pelanggan, OrderServis.dariCatatan(meta, c['Jenis servis'], c['Harga servis']));
      });
    });
  }

  private bacaKatalog(entri: Catatan[]): ItemServis[] {
    return entri.filter(e => e.section === 'Jenis Servis')
      .map(e => this.coba(() => this.buatItem(e))).filter((i): i is ItemServis => !!i);
  }

  private bacaPelangganUnik(dataPelanggan: Catatan[]): Pelanggan[] {
    const terlihat = new Set<string>();
    const hasil: Pelanggan[] = [];
    dataPelanggan.forEach(c => {
      const kunci = Kendaraan.normalisasiPlat(c['Plat kendaraan'] ?? '');
      if (terlihat.has(kunci)) return;
      terlihat.add(kunci);
      const pelanggan = this.coba(() => this.buatPelanggan(c));
      if (pelanggan) hasil.push(pelanggan);
    });
    return hasil;
  }

  private bacaTransaksi(bengkel: Bengkel): Transaksi[] {
    return bengkel.semuaTugas().filter(t => t.kode.startsWith('TRX-')).map(t => ({
      id: t.kode, name: t.namaPelanggan, plate: t.plat, service: t.layanan || 'Belum tercatat',
      mechanic: t.namaMekanik, date: t.dicatatPada, price: t.harga,
      status: bengkel.cariMekanik(t.namaMekanik)?.statusRingkas(t) ?? 'Menunggu',
    }));
  }
}
