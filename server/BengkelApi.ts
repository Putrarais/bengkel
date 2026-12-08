import {
  Admin, AppException, Bengkel, ConflictException, ForbiddenException, InvalidArgumentException, ItemServis, Kendaraan,
  Kasir, Mekanik, NotFoundException, OrderServis, Pelanggan, UnauthorizedException, wajibIsi, type TugasServis,
} from './domain/index.js';
import type { Keamanan } from './Keamanan.js';
import type { PelangganRow, PetugasRow, Repositori, WorkOrderRow } from './Repositori.js';
import type {
  LayananDto, MontirDto, PelangganDto, Peran, PermintaanApi, ResponApi, SesiDto, TugasDto, Transaksi,
} from './tipe.js';

type Input = Record<string, unknown>;
interface Konteks { data: Input; pengguna: SesiDto | null }
type Hak = 'publik' | readonly Peran[];
interface Rute { hak: Hak; jalankan: (konteks: Konteks) => Promise<unknown> }

const SEMUA: readonly Peran[] = ['Admin', 'Kasir', 'Montir'];
const ADMIN_KASIR: readonly Peran[] = ['Admin', 'Kasir'];
const BATAS_WORK_ORDER = 1000;
const kodeTransaksi = (id: number) => `TRX-${String(id).padStart(4, '0')}`;

function teks(data: Input, kunci: string, label: string): string {
  const nilai = data[kunci];
  if (typeof nilai !== 'string') throw new InvalidArgumentException(`${label} wajib diisi.`);
  return nilai;
}
const teksOpsional = (data: Input, kunci: string) => (typeof data[kunci] === 'string' ? (data[kunci] as string) : '');
function angka(data: Input, kunci: string, label: string): number {
  const nilai = data[kunci];
  const hasil = typeof nilai === 'number' ? nilai : typeof nilai === 'string' && nilai.trim() !== '' ? Number(nilai) : NaN;
  if (!Number.isFinite(hasil)) throw new InvalidArgumentException(`${label} harus berupa angka.`);
  return hasil;
}

/**
 * Pusat aturan bisnis (lapisan logika di Vercel): validasi input, pembatasan rute per peran,
 * penghitungan total biaya, dan pengaturan antrean. Hanya `handle()` yang dapat dipanggil dari luar.
 */
export class BengkelApi {
  private readonly rute: Readonly<Record<string, Rute>> = {
    login: { hak: 'publik', jalankan: k => this.login(k) },
    statusPublik: { hak: 'publik', jalankan: () => this.statusPublik() },
    cekPlat: { hak: 'publik', jalankan: k => this.cekPlat(k) },
    sesi: { hak: SEMUA, jalankan: async k => k.pengguna },
    tambahPetugas: { hak: ['Admin'], jalankan: k => this.tambahPetugas(k) },
    tambahLayanan: { hak: ['Admin'], jalankan: k => this.tambahLayanan(k) },
    daftarLayanan: { hak: ADMIN_KASIR, jalankan: () => this.daftarLayanan() },
    tambahPelanggan: { hak: ADMIN_KASIR, jalankan: k => this.tambahPelanggan(k) },
    daftarPelanggan: { hak: ADMIN_KASIR, jalankan: () => this.daftarPelanggan() },
    hapusPelanggan: { hak: ADMIN_KASIR, jalankan: k => this.hapusPelanggan(k) },
    daftarMontir: { hak: ADMIN_KASIR, jalankan: () => this.daftarMontir() },
    buatWorkOrder: { hak: ADMIN_KASIR, jalankan: k => this.buatWorkOrder(k) },
    daftarWorkOrder: { hak: ADMIN_KASIR, jalankan: () => this.daftarWorkOrder() },
    hapusWorkOrder: { hak: SEMUA, jalankan: k => this.hapusWorkOrder(k) },
    antreanSaya: { hak: ['Montir'], jalankan: k => this.antreanSaya(k) },
    selesaikan: { hak: ['Montir'], jalankan: k => this.selesaikan(k) },
  };

  /** Repositori disuntikkan lewat konstruktor (Dependency Injection), bukan dibuat di sini. */
  constructor(private readonly repo: Repositori, private readonly keamanan: Keamanan) {}

  async handle(permintaan: PermintaanApi): Promise<ResponApi> {
    try {
      const rute = Object.prototype.hasOwnProperty.call(this.rute, permintaan.aksi) ? this.rute[permintaan.aksi] : undefined;
      if (!rute) throw new NotFoundException(`Aksi "${permintaan.aksi}" tidak dikenal.`);
      const pengguna = rute.hak === 'publik' ? null : this.keamanan.periksaToken(permintaan.token);
      if (pengguna && rute.hak !== 'publik' && !rute.hak.includes(pengguna.peran)) {
        throw new ForbiddenException('Peran Anda tidak diizinkan mengakses fitur ini.');
      }
      const data = await rute.jalankan({ data: permintaan.data ?? {}, pengguna });
      return { status: 200, body: { ok: true, data } };
    } catch (error) {
      if (error instanceof AppException) {
        return { status: error.kodeHttp, body: { ok: false, pesan: error.message, kode: error.kodeHttp } };
      }
      console.error('Kesalahan tak terduga:', error);
      return { status: 500, body: { ok: false, pesan: 'Terjadi kesalahan pada server.', kode: 500 } };
    }
  }

  // ---------- Akun ----------

  private async login({ data }: Konteks) {
    const username = teks(data, 'username', 'Username').trim().toLowerCase();
    const password = teks(data, 'password', 'Password');
    const petugas = await this.repo.cariPetugasByUsername(username);
    if (!this.keamanan.cocok(password, petugas?.password_hash) || !petugas) {
      throw new UnauthorizedException('Username atau password salah.');
    }
    const sesi: SesiDto = { id: petugas.id, username: petugas.username, nama: petugas.nama, peran: petugas.role };
    return { token: this.keamanan.buatToken(sesi), sesi };
  }

  private async tambahPetugas({ data, pengguna }: Konteks): Promise<{ id: string }> {
    const username = wajibIsi(teks(data, 'username', 'Username'), 'Username').toLowerCase();
    if (!/^[a-z0-9_.-]{3,30}$/.test(username)) {
      throw new InvalidArgumentException('Username 3-30 karakter: huruf kecil, angka, titik, strip, atau underscore.');
    }
    const password = teks(data, 'password', 'Password');
    if (password.length < 6) throw new InvalidArgumentException('Password minimal 6 karakter.');
    const umur = angka(data, 'umur', 'Umur');
    if (!Number.isInteger(umur) || umur < 0 || umur > 120) throw new InvalidArgumentException('Umur tidak valid.');
    const role = teks(data, 'peran', 'Role') as Peran;
    if (!SEMUA.includes(role)) throw new InvalidArgumentException('Role petugas tidak valid.');
    const nama = teks(data, 'nama', 'Nama lengkap');
    const telepon = teksOpsional(data, 'telepon');
    const orang = this.admin(pengguna).daftarkanPetugas(role, nama, telepon); // subkelas Orang sesuai peran
    await this.repo.tambahPetugas({
      username, password_hash: this.keamanan.hash(password), nama: orang.getNama(), telepon: orang.getTelepon(), umur, role,
    });
    return { id: username };
  }

  // ---------- Master data ----------

  private async tambahLayanan({ data, pengguna }: Konteks): Promise<LayananDto> {
    const harga = angka(data, 'harga', 'Harga');
    if (!Number.isInteger(harga)) throw new InvalidArgumentException('Harga harus bilangan bulat (rupiah).');
    const item = this.admin(pengguna).tambahLayanan(teks(data, 'nama', 'Nama servis'), teks(data, 'jenis', 'Jenis kendaraan'), teks(data, 'kategori', 'Kategori'), harga);
    const baris = await this.repo.tambahLayanan({
      nama: item.getNama(), jenis_kendaraan: item.getJenisLayanan(), kategori: item.getKategori(), harga: item.getHarga(),
    });
    return this.keLayananDto(baris);
  }

  private async daftarLayanan(): Promise<LayananDto[]> {
    return (await this.repo.daftarLayanan()).map(baris => this.keLayananDto(baris));
  }

  private async tambahPelanggan({ data, pengguna }: Konteks): Promise<PelangganDto> {
    const kendaraan = Kendaraan.dari(
      teks(data, 'jenis', 'Jenis kendaraan'), teks(data, 'plat', 'Plat nomor'), teksOpsional(data, 'merek'), teksOpsional(data, 'spek'),
    );
    const pelanggan = this.pelaksana(pengguna).daftarkanPelanggan(teks(data, 'nama', 'Nama pelanggan'), teksOpsional(data, 'telepon'), kendaraan);
    const baris = await this.repo.tambahPelanggan({
      nama: pelanggan.getNama(), telepon: pelanggan.getTelepon(), jenis_kendaraan: kendaraan.getJenis(),
      merek: kendaraan.getMerek(), spek: kendaraan.getSpek(), plat: kendaraan.getPlatNomor(),
      plat_norm: Kendaraan.normalisasiPlat(kendaraan.getPlatNomor()),
    });
    return this.kePelangganDto(baris);
  }

  private async daftarPelanggan(): Promise<PelangganDto[]> {
    return (await this.repo.daftarPelanggan()).map(baris => this.kePelangganDto(baris));
  }

  private async hapusPelanggan({ data }: Konteks): Promise<{ id: number }> {
    const id = angka(data, 'id', 'ID pelanggan');
    const pelanggan = await this.repo.cariPelanggan(id);
    if (!pelanggan) throw new NotFoundException('Pelanggan tidak ditemukan.');
    await this.repo.hapusPelanggan(id);
    return { id };
  }

  private async daftarMontir(): Promise<MontirDto[]> {
    const { bengkel, montir } = await this.muat();
    return montir.map(m => ({
      id: m.id, nama: m.nama, telepon: m.telepon, aktif: bengkel.cariMekanik(m.nama)?.antreanAktif().length ?? 0,
    }));
  }

  // ---------- Work order & antrean ----------

  private async buatWorkOrder({ data, pengguna }: Konteks): Promise<TugasDto> {
    const idLayanan = [...new Set((Array.isArray(data.layananIds) ? data.layananIds : []).map(Number))];
    if (!idLayanan.length || idLayanan.some(id => !Number.isInteger(id))) {
      throw new InvalidArgumentException('Pilih minimal satu layanan.');
    }
    const [pelangganRow, montir, katalog] = await Promise.all([
      this.repo.cariPelanggan(angka(data, 'pelangganId', 'Kendaraan pelanggan')),
      this.repo.cariPetugasById(teks(data, 'montirId', 'Montir')),
      this.repo.daftarLayanan(),
    ]);
    if (!pelangganRow) throw new NotFoundException('Pelanggan tidak ditemukan.');
    if (!montir || montir.role !== 'Montir') throw new NotFoundException('Montir tidak ditemukan.');
    const dipilih = idLayanan.map(id => {
      const baris = katalog.find(item => item.id === id);
      if (!baris) throw new NotFoundException(`Layanan #${id} tidak ditemukan.`);
      return baris;
    });

    // Total dihitung di server dari harga di basis data; harga kiriman klien diabaikan.
    const kendaraan = this.keKendaraan(pelangganRow);
    const order = this.pelaksana(pengguna).buatWorkOrder(
      new Pelanggan(pelangganRow.nama, pelangganRow.telepon, kendaraan),
      dipilih.map(r => new ItemServis(r.nama, r.jenis_kendaraan, r.kategori, r.harga)),
      { id: 'baru', kode: 'baru', dicatatPada: new Date().toISOString(), urutan: 0 },
    );
    const rincian = dipilih.map(r => ({ nama: r.nama, kategori: r.kategori, harga: r.harga }));
    const baru = { pelanggan_id: pelangganRow.id, petugas_id: montir.id, total: order.getHarga() ?? 0, rincian };

    // Petugas kosong -> langsung Proses; sibuk -> Pending dengan nomor urut.
    const { bengkel } = await this.muat();
    const jumlahAktif = bengkel.cariMekanik(montir.nama)?.antreanAktif().length ?? 0;
    let status: 'Proses' | 'Pending' = jumlahAktif === 0 ? 'Proses' : 'Pending';
    let hasil: { id: number };
    try {
      hasil = await this.repo.tambahWorkOrder({ ...baru, status });
    } catch (error) {
      // Permintaan lain merebut slot Proses lebih dulu (dijaga indeks unik di basis data).
      if (status !== 'Proses' || !(error instanceof ConflictException)) throw error;
      status = 'Pending';
      hasil = await this.repo.tambahWorkOrder({ ...baru, status });
    }
    return {
      id: String(hasil.id), kode: kodeTransaksi(hasil.id), plat: kendaraan.getPlatNomor(), jenis: kendaraan.getJenis(),
      montir: montir.nama, layanan: rincian.map(i => i.nama).join(' + '),
      status: status === 'Proses' ? 'Sedang diproses' : `Menunggu no. ${jumlahAktif}`, selesai: false,
    };
  }

  private async daftarWorkOrder(): Promise<Transaksi[]> {
    const { bengkel, baris } = await this.muat();
    return bengkel.semuaTugas().map(t => ({
      id: t.kode, name: t.namaPelanggan, plate: t.plat, service: t.layanan ?? '', mechanic: t.namaMekanik,
      date: t.dicatatPada, price: t.harga, status: bengkel.cariMekanik(t.namaMekanik)?.statusRingkas(t) ?? 'Menunggu',
      items: baris.get(t.id)?.rincian ?? [],
    }));
  }

  private async antreanSaya({ pengguna }: Konteks): Promise<TugasDto[]> {
    const { bengkel } = await this.muat();
    const mekanik = bengkel.cariMekanik(pengguna?.nama ?? '');
    return (mekanik?.getListTugas() ?? []).map(t => this.keTugasDto(t, bengkel));
  }

  private async selesaikan({ data, pengguna }: Konteks): Promise<{ selanjutnya: string | null }> {
    const id = angka(data, 'id', 'ID work order');
    const baris = await this.repo.cariWorkOrder(id);
    if (!baris) throw new NotFoundException('Work order tidak ditemukan.');
    if (baris.petugas.id !== pengguna?.id) throw new ForbiddenException('Work order ini bukan antrean Anda.');

    const { bengkel } = await this.muat();
    const mekanik = bengkel.cariMekanik(baris.petugas.nama);
    if (!mekanik) throw new NotFoundException('Montir tidak ditemukan.');
    mekanik.selesaikanTugas(String(id)); // memastikan hanya kendaraan paling depan yang selesai

    await this.repo.ubahStatusWorkOrder(id, 'Selesai', new Date().toISOString());
    // Pekerjaan Pending tertua otomatis naik menjadi Proses.
    const berikutnya = mekanik.antreanAktif()[0];
    if (berikutnya) await this.repo.ubahStatusWorkOrder(Number(berikutnya.id), 'Proses');
    return { selanjutnya: berikutnya?.kode ?? null };
  }

  private async hapusWorkOrder({ data, pengguna }: Konteks): Promise<{ id: number; selanjutnya: string | null }> {
    const mentah = data.id;
    const id = typeof mentah === 'string' && /^TRX-\d+$/i.test(mentah.trim())
      ? Number(mentah.trim().slice(4))
      : angka(data, 'id', 'ID work order');
    if (!Number.isInteger(id) || id <= 0) throw new InvalidArgumentException('ID work order tidak valid.');
    const baris = await this.repo.cariWorkOrder(id);
    if (!baris) throw new NotFoundException('Work order tidak ditemukan.');
    if (pengguna?.peran === 'Montir' && baris.petugas.id !== pengguna.id) {
      throw new ForbiddenException('Work order ini bukan antrean Anda.');
    }

    let berikutnyaId: number | null = null;
    let berikutnyaKode: string | null = null;
    if (baris.status === 'Proses') {
      const { bengkel } = await this.muat();
      const mekanik = bengkel.cariMekanik(baris.petugas.nama);
      const berikutnya = mekanik?.antreanAktif().find(t => t.id !== String(id));
      if (berikutnya) {
        berikutnyaId = Number(berikutnya.id);
        berikutnyaKode = berikutnya.kode;
      }
    }

    await this.repo.hapusWorkOrder(id);
    if (berikutnyaId !== null) {
      await this.repo.ubahStatusWorkOrder(berikutnyaId, 'Proses');
    }
    return { id, selanjutnya: berikutnyaKode };
  }

  // ---------- Halaman publik ----------

  private async statusPublik(): Promise<TugasDto[]> {
    const { bengkel } = await this.muat();
    return bengkel.tugasAktif().map(t => ({ ...this.keTugasDto(t, bengkel), kode: '', plat: t.plat.replace(/\d+/g, '•••') }));
  }

  private async cekPlat({ data }: Konteks): Promise<TugasDto | null> {
    const plat = wajibIsi(teks(data, 'plat', 'Plat nomor'), 'Plat nomor');
    const { bengkel } = await this.muat();
    const tugas = bengkel.cariTugasTerakhirByPlat(plat);
    return tugas ? { ...this.keTugasDto(tugas, bengkel), kode: '' } : null;
  }

  // ---------- Internal ----------

  /** Pelaku di model domain: Admin atau Kasir sesuai peran di token. */
  private pelaksana(pengguna: SesiDto | null): Kasir {
    if (pengguna?.peran === 'Admin') return new Admin(pengguna.nama);
    if (pengguna?.peran === 'Kasir') return new Kasir(pengguna.nama);
    throw new ForbiddenException('Peran Anda tidak diizinkan mengakses fitur ini.');
  }

  private admin(pengguna: SesiDto | null): Admin {
    if (pengguna?.peran !== 'Admin') throw new ForbiddenException('Hanya Admin yang diizinkan.');
    return new Admin(pengguna.nama);
  }

  /** Membangun objek domain Bengkel (mekanik + antreannya) dari basis data. */
  private async muat(): Promise<{ bengkel: Bengkel; montir: PetugasRow[]; baris: Map<string, WorkOrderRow> }> {
    const [montir, daftar] = await Promise.all([this.repo.daftarMontir(), this.repo.daftarWorkOrder(BATAS_WORK_ORDER)]);
    const bengkel = new Bengkel('Bengkel');
    for (const m of montir) this.coba(() => bengkel.tambahMekanik(new Mekanik(m.nama, m.telepon)));
    const baris = new Map<string, WorkOrderRow>();
    for (const r of daftar) {
      baris.set(String(r.id), r);
      this.coba(() => {
        const mekanik = bengkel.cariMekanik(r.petugas.nama);
        if (!mekanik) return;
        const pelanggan = new Pelanggan(r.pelanggan.nama, r.pelanggan.telepon, this.keKendaraan(r.pelanggan));
        const meta = { id: String(r.id), kode: kodeTransaksi(r.id), dicatatPada: r.dibuat, urutan: r.id };
        mekanik.kerjakanServis(pelanggan, OrderServis.dariCatatan(meta, r.rincian.map(i => i.nama).join(' + '), String(r.total)));
        if (r.status === 'Selesai') mekanik.pulihkanSelesai(String(r.id));
      });
    }
    return { bengkel, montir, baris };
  }

  private coba(aksi: () => void): void {
    try { aksi(); } catch (error) {
      if (!(error instanceof AppException)) throw error;
      console.warn('Data dilewati:', error.message);
    }
  }

  private keKendaraan(p: PelangganRow): Kendaraan {
    return Kendaraan.dari(p.jenis_kendaraan, p.plat, p.merek, p.spek);
  }

  private keTugasDto(t: TugasServis, bengkel: Bengkel): TugasDto {
    return {
      id: t.id, kode: t.kode, plat: t.plat, jenis: t.jenisKendaraan, montir: t.namaMekanik,
      layanan: t.layanan ?? '', status: bengkel.statusTugas(t), selesai: t.selesai,
    };
  }

  private kePelangganDto(p: PelangganRow): PelangganDto {
    return { id: p.id, nama: p.nama, telepon: p.telepon, jenis: p.jenis_kendaraan, merek: p.merek, spek: p.spek, plat: p.plat };
  }

  private keLayananDto(l: { id: number; nama: string; jenis_kendaraan: LayananDto['jenis']; kategori: LayananDto['kategori']; harga: number }): LayananDto {
    return { id: l.id, nama: l.nama, jenis: l.jenis_kendaraan, kategori: l.kategori, harga: l.harga };
  }
}
