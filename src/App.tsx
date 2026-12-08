import { useEffect, useRef, useState } from 'react';
import type { PelangganDto, LayananDto, MontirDto, SesiDto, TugasDto, Transaksi as Transaction } from '../server/tipe';
import { ApiClient, ApiError, pesanDariError } from './api/ApiClient';
import { LayananBengkel, dataKosong, type DataMuat } from './api/LayananBengkel';
import { cetakNota } from './nota';

// Composition root browser: ApiClient dibungkus kelas layanan; browser tidak memegang kunci basis data.
const layananBengkel = new LayananBengkel(new ApiClient());

type IconName = 'users' | 'wrench' | 'car' | 'user' | 'phone' | 'grid' | 'save' | 'trash' | 'arrow' | 'gear' | 'shield';
function Icon({ name, className = 'w-5 h-5' }: { name: IconName; className?: string }) {
  const paths: Record<IconName, React.ReactNode> = {
    users: <><circle cx="9" cy="8" r="3" /><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v2" /></>,
    user: <><circle cx="12" cy="7" r="4" /><path d="M4 21v-2a8 8 0 0 1 16 0v2" /></>,
    wrench: <path d="M14 6a6 6 0 0 0-7 8L2 19a2.1 2.1 0 0 0 3 3l6-6a6 6 0 0 0 8-8l-4 4-4-4 4-4Z" />,
    car: <><path d="m4 10 2-6h12l2 6M3 11h18v8H3zM5 19v2m14-2v2M6 14h2m8 0h2" /></>,
    phone: <path d="m7 3-4 2c-1 8 8 17 16 16l2-4-5-3-2 2-6-6 2-2Z" />,
    grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    save: <><path d="M4 3h14l3 3v15H3V3Zm3 0v7h10V3M7 21v-7h10v7" /></>,
    trash: <><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7" /></>,
    arrow: <path d="M4 12h16m-6-6 6 6-6 6" />,
    gear: <><path d="m9 3 1-2h4l1 2 3 2 3 1 1 4-2 2v3l1 3-3 3-3-1h-3l-2 2-4-1-1-3-2-3-2-1v-4l2-1 2-3 1-3Z" /><circle cx="12" cy="12" r="4" /></>,
    shield: <><path d="m12 2 9 4v7c0 5-9 9-9 9s-9-4-9-9V6Z" /><path d="m8 12 3 3 5-6" /></>,
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={`${className} shrink-0`} aria-hidden="true">{paths[name]}</svg>;
}

const pages = [
  { title: 'Data Petugas', icon: 'users', description: 'Kelola informasi dan akses tim bengkel Anda.' },
  { title: 'Data Pelanggan', icon: 'car', description: 'Catat pelanggan dan kendaraannya. Plat nomor harus unik.' },
  { title: 'Jenis Servis', icon: 'wrench', description: 'Atur layanan bengkel dan harga servis kendaraan.' },
  { title: 'Riwayat Transaksi', icon: 'grid', description: 'Telusuri catatan servis, biaya, dan status pengerjaan pelanggan.' },
  { title: 'Work Order', icon: 'wrench', description: 'Pilih kendaraan, montir, dan beberapa jasa atau sparepart.' },
] as const;
const fields = [
  [
    { label: 'Username', placeholder: 'Masukkan username', icon: 'user' },
    { label: 'Password', placeholder: 'Minimal 6 karakter', icon: 'shield', type: 'password' },
    { label: 'Nama lengkap', placeholder: 'Masukkan nama lengkap', icon: 'user' },
    { label: 'Umur', placeholder: 'Contoh: 28', icon: 'grid', type: 'number' },
    { label: 'No. telepon', placeholder: '08xxxxxxxxxx', icon: 'phone', type: 'tel' },
    { label: 'Role', placeholder: 'Pilih role petugas', icon: 'shield', options: ['Admin', 'Montir', 'Kasir'] },
  ],
  [
    { label: 'Nama lengkap', placeholder: 'Masukkan nama pelanggan', icon: 'user' },
    { label: 'No. telepon', placeholder: '08xxxxxxxxxx', icon: 'phone', type: 'tel' },
    { label: 'Jenis kendaraan', placeholder: 'Pilih jenis kendaraan', icon: 'car', options: ['Mobil', 'Motor'] },
    { label: 'Merek kendaraan', placeholder: 'Contoh: Toyota Avanza', icon: 'car' },
    { label: 'Spek kendaraan', placeholder: 'Contoh: 1.5 G MT, 2022', icon: 'gear' },
    { label: 'Plat kendaraan', placeholder: 'Contoh: B 1234 ABC', icon: 'grid' },
  ],
  [
    { label: 'Nama servis', placeholder: 'Contoh: Ganti oli mesin', icon: 'wrench' },
    { label: 'Jenis kendaraan', placeholder: 'Pilih jenis kendaraan', icon: 'car', options: ['Mobil', 'Motor', 'Semua'] },
    { label: 'Kategori', placeholder: 'Pilih kategori servis', icon: 'grid', options: ['Jasa', 'Sparepart'] },
    { label: 'Harga', placeholder: 'Masukkan harga dalam rupiah', icon: 'grid', type: 'number' },
  ],
] as { label: string; placeholder: string; icon: IconName; type?: string; options?: string[] }[][];

function MagneticActions({ onReset }: { onReset: () => void }) {
  const area = useRef<HTMLDivElement>(null);
  const [pull, setPull] = useState({ x: 0, y: 0, power: 0 });
  return (
    <div ref={area} className="relative flex flex-wrap items-center gap-3 py-3"
      onPointerMove={e => {
        const box = area.current!.getBoundingClientRect();
        const x = e.clientX - box.left - 100;
        const y = e.clientY - box.top - box.height / 2;
        setPull({ x: x * 0.055, y: y * 0.12, power: Math.max(0, 1 - Math.hypot(x, y) / 270) });
      }} onPointerLeave={() => setPull({ x: 0, y: 0, power: 0 })}>
      <button type="submit" style={{ transform: `translate(${pull.x}px, ${pull.y}px)` }}
        className="relative z-10 flex min-h-12 items-center justify-center gap-3 rounded-xl bg-[#122d68] px-9 text-sm font-semibold text-white shadow-lg shadow-blue-950/15 transition-transform duration-200 motion-reduce:transform-none focus-visible:ring-2 focus-visible:ring-amber-500">
        <Icon name="save" /> Simpan data <Icon name="arrow" className="ml-4 h-4 w-4" />
      </button>
      <button type="button" onClick={onReset} style={{ transform: `translate(${-pull.power * 9}px, ${-pull.y * 0.3}px)` }}
        className="flex min-h-12 items-center gap-2 rounded-xl border border-red-200 bg-white px-5 text-sm font-medium text-red-700 transition-transform duration-300 motion-reduce:transform-none focus-visible:ring-2 focus-visible:ring-red-600">
        <Icon name="trash" className="h-4 w-4" /> Hapus
      </button>
      <span aria-hidden="true" style={{ transform: `translate(${-pull.power * 25}px, ${pull.y}px) rotate(${pull.power * -25}deg)` }}
        className="ml-auto hidden h-7 w-7 items-center justify-center rounded-lg border border-[#dec68e] bg-[#fcf7ea] text-[#9a762a] transition-transform duration-300 motion-reduce:transform-none lg:flex">✦</span>
    </div>
  );
}

function ServicePage({ customer, name, tugas, onCek, onComplete, onDelete, onBack }: {
  customer: boolean; name: string; tugas: TugasDto[]; onCek: (plat: string) => Promise<TugasDto | null>;
  onComplete: (id: string) => void; onDelete?: (id: string) => void; onBack: () => void;
}) {
  const [plate, setPlate] = useState('');
  const [searched, setSearched] = useState('');
  const [found, setFound] = useState<TugasDto | null>(null);
  const [cekGalat, setCekGalat] = useState('');
  const mine = tugas;
  const active = tugas.filter(entry => !entry.selesai);
  const queue = tugas;
  async function cek(e: React.FormEvent) {
    e.preventDefault();
    const nilai = plate.trim();
    setSearched(nilai); setCekGalat(''); setFound(null);
    try { setFound(await onCek(nilai)); } catch (error) { setCekGalat(pesanDariError(error)); }
  }
  const status = (entry: TugasDto) => entry.status;
  function row(entry: TugasDto) {
    return <div key={entry.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#dce3ef] bg-[#f7f9fd] p-4">
      <div><p className="font-semibold tracking-wide">{entry.plat}</p><p className="mt-1 text-sm text-slate-600">{entry.jenis} · {entry.montir}</p>{entry.layanan && <p className="mt-1 text-sm text-[#355583]">{entry.layanan}</p>}</div>
      <span className="inline-flex flex-wrap items-center gap-3">
        <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${entry.selesai ? 'bg-green-100 text-green-800' : status(entry) === 'Sedang diproses' ? 'bg-amber-100 text-amber-900' : 'bg-slate-200 text-slate-700'}`}>{status(entry)}</span>
        {!customer && active[0]?.id === entry.id && (
          <button type="button" onClick={() => onComplete(entry.id)} aria-label={`Selesaikan servis ${entry.plat}`} className="min-h-11 rounded-lg bg-[#236537] px-4 text-sm font-semibold text-white hover:bg-[#194c29] focus-visible:ring-2 focus-visible:ring-green-700 focus-visible:ring-offset-2">
            Selesai
          </button>
        )}
        {!customer && onDelete && (
          <button type="button" onClick={() => { if (window.confirm(`Hapus antrean servis ${entry.plat}?`)) onDelete(entry.id); }} aria-label={`Hapus antrean servis ${entry.plat}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-sm font-medium text-red-700 hover:bg-red-50 focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2">
            <Icon name="trash" className="h-4 w-4" /> Hapus
          </button>
        )}
      </span>
    </div>;
  }
  return <div className="min-h-screen overflow-x-hidden bg-[#eef3fb] font-sans text-[#142b51]">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b-4 border-[#c5a052] bg-[#102757] px-6 py-5 text-white md:px-12">
      <div className="flex items-center gap-3"><Icon name="wrench" className="h-8 w-8" /><span className="font-serif text-2xl font-bold">BENGKEL</span></div>
      <button onClick={onBack} className="min-h-11 rounded-lg border border-slate-500 px-4 text-sm hover:bg-[#274b91] focus-visible:ring-2 focus-visible:ring-amber-300">{customer ? 'Kembali ke Login' : 'Keluar'}</button>
    </header>
    <main className="mx-auto max-w-3xl px-5 py-10 md:py-16">
      <p className="text-xs font-semibold tracking-[0.2em] text-[#78602c]">{customer ? 'KHUSUS PELANGGAN' : `WORKSPACE MONTIR · ${name}`}</p>
      <h1 className="mt-3 text-3xl font-bold md:text-4xl">{customer ? 'Status servis bengkel' : 'Antrean saya'}</h1>
      <div className="mt-4 h-1 w-32 rounded-full bg-[#c5a052]" />
      <p className="mb-7 mt-5 text-sm leading-6 text-slate-600">{customer ? 'Masukkan plat nomor lengkap untuk melihat status servis kendaraan Anda.' : 'Kerjakan kendaraan sesuai urutan. Selesaikan servis untuk melanjutkan antrean berikutnya.'}</p>
      <section className="space-y-5 rounded-2xl border border-[#dce2ec] bg-white p-5 shadow-xl shadow-blue-950/5 md:p-8">
        {customer ? <>
          <form onSubmit={cek} className="flex flex-wrap gap-3">
            <label className="w-full text-sm font-medium" htmlFor="plate-check">Plat nomor Anda</label>
            <input id="plate-check" required value={plate} onChange={e => setPlate(e.target.value)} placeholder="Contoh: E 1234 AB" className="min-h-12 min-w-0 flex-1 rounded-lg border border-slate-300 px-4 text-sm uppercase outline-none focus-visible:ring-2 focus-visible:ring-blue-700" />
            <button className="min-h-12 rounded-lg bg-[#122d68] px-7 text-sm font-semibold text-white focus-visible:ring-2 focus-visible:ring-amber-600">Cek</button>
          </form>
          {searched && <div role="status" className="space-y-3 border-t border-slate-200 pt-5"><h2 className="text-base font-semibold">Hasil pencarian</h2>{found ? row(found) : cekGalat ? <p className="rounded-lg bg-red-100 p-4 text-sm text-red-900">{cekGalat}</p> : <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Plat tidak ditemukan. Pastikan nomor benar atau hubungi petugas bengkel.</p>}</div>}
          {['Sedang diproses', 'Menunggu antrean'].map((title, group) => <div key={title}><h2 className="mb-3 text-sm font-semibold">{title}</h2><div className="space-y-3">{queue.filter(entry => !entry.selesai && (group === 0 ? status(entry) === 'Sedang diproses' : status(entry) !== 'Sedang diproses')).map(entry => row(entry))}<p className="text-xs text-slate-600">{queue.filter(entry => !entry.selesai && (group === 0 ? status(entry) === 'Sedang diproses' : status(entry) !== 'Sedang diproses')).length} kendaraan</p></div></div>)}
        </> : <>
          <div className="flex items-center justify-between"><h2 className="font-semibold">Antrean servis · {name}</h2><span className="text-sm text-slate-600">{active.length} kendaraan aktif</span></div>
          <div className="space-y-3">{active.map(entry => row(entry))}{!active.length && <p className="rounded-xl bg-[#f1f5fa] p-5 text-sm text-slate-600">Belum ada antrean aktif untuk Anda.</p>}</div>
          <button disabled={!active.length} onClick={() => onComplete(active[0].id)} className="flex min-h-12 items-center gap-2 rounded-xl bg-[#236537] px-6 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-600 focus-visible:ring-2 focus-visible:ring-green-700"><Icon name="shield" /> Selesai</button>
          <p className="text-sm text-slate-600" role="status">{mine.filter(entry => entry.selesai).length} servis selesai. Tombol Selesai menyelesaikan kendaraan paling atas.</p>
        </>}
      </section>
      <p className="mt-6 text-center text-sm leading-6 text-slate-600">Antrean diperbarui otomatis setiap 10 detik.</p>
    </main>
  </div>;
}

function LoginPage({ onLogin, onCustomer }: { onLogin: (username: string, password: string) => Promise<void>; onCustomer: () => void }) {
  const [galat, setGalat] = useState('');
  const [proses, setProses] = useState(false);
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-[#eef3ff] font-sans text-[#0b285f] md:flex-row">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(135deg,transparent_45%,#e3ebfb_45%,#f7f9ff_65%,transparent_65%)]" />
      <aside className="relative z-10 flex items-center justify-center overflow-hidden border-b-8 border-[#c39b47] bg-[#092354] px-8 py-8 text-white md:min-h-screen md:w-[27%] md:border-r-8 md:border-b-0">
        <div aria-hidden="true" className="absolute -left-32 top-0 h-full w-56 rotate-45 bg-[#123a7a]" />
        <div aria-hidden="true" className="absolute -bottom-32 left-0 h-[600px] w-12 rotate-45 bg-[#173f83]" />
        <div className="relative flex items-center gap-4 md:-mt-24 md:flex-col md:gap-7">
          <span className="relative grid h-16 w-16 place-items-center md:h-32 md:w-32">
            <Icon name="gear" className="absolute h-full w-full" />
            <span className="rounded-full bg-[#092354] p-2"><Icon name="wrench" className="h-9 w-9 md:h-20 md:w-20" /></span>
          </span>
          <div><p className="font-serif text-3xl font-bold tracking-wide lg:text-5xl">BENGKEL</p><div className="mt-2 h-1.5 rounded-full bg-gradient-to-r from-[#b38b3d] via-[#f7e5b6] to-[#b38b3d]" /></div>
        </div>
      </aside>
      <main className="relative flex min-w-0 flex-1 items-center justify-center px-6 py-16 md:px-12">
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-14 rotate-12 text-[#ccdaf4]"><Icon name="gear" className="h-64 w-64" /></div>
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-16 -left-14 text-[#ccdaf4]"><Icon name="gear" className="h-56 w-56" /></div>
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 right-0 h-64 w-12 rotate-45 bg-gradient-to-b from-[#bd913d] via-[#f5dfaa] to-[#bd913d] shadow-[24px_0_0_#12366f,44px_0_0_#092354]" />
        <section className="relative z-10 w-full max-w-[680px]">
          <div className="mb-10 flex items-center justify-center gap-5 md:gap-7">
            <span className="grid h-20 w-20 shrink-0 place-items-center rounded-full bg-[#0b285f] text-white md:h-28 md:w-28"><Icon name="user" className="h-12 w-12 md:h-16 md:w-16" /></span>
            <div className="border-l-2 border-[#163368] pl-5 md:pl-7">
              <h1 className="text-5xl font-bold tracking-tight md:text-6xl">Login</h1>
              <div className="mt-3 h-1.5 rounded-full bg-gradient-to-r from-[#b58a34] via-[#f1d99a] to-[#b58a34]" />
              <div className="mt-1.5 h-1.5 w-[88%] rounded-full bg-[#0b285f]" />
            </div>
          </div>
          <p className="-mt-5 mb-10 text-center text-base font-medium md:text-lg">Masuk ke Sistem Manajemen Bengkel</p>
          <form onSubmit={async e => {
            e.preventDefault();
            const form = e.currentTarget;
            const data = new FormData(form);
            setProses(true); setGalat('');
            try { await onLogin(String(data.get('name') || ''), String(data.get('password') || '')); form.reset(); }
            catch (error) { setGalat(pesanDariError(error)); }
            finally { setProses(false); }
          }} className="space-y-5">
            {[
              { name: 'name', label: 'Username', icon: 'user' as IconName, type: 'text' },
              { name: 'password', label: 'Password', icon: 'shield' as IconName, type: 'password' },
            ].map(field => <div key={field.name} className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-6 flex items-center"><Icon name={field.icon} className="h-7 w-7" /></span>
              <label htmlFor={`login-${field.name}`} className="sr-only">{field.label}</label>
              <input id={`login-${field.name}`} name={field.name} type={field.type} required autoComplete={field.name === 'password' ? 'current-password' : 'username'} autoCapitalize="none" placeholder={field.label}
                className="min-h-17 w-full rounded-[22px] border-2 border-[#b6c9eb] bg-white/90 py-4 pl-20 pr-6 text-lg shadow-md shadow-blue-900/5 outline-none placeholder:text-slate-500 focus:border-[#234f98] focus-visible:ring-2 focus-visible:ring-[#c4a258]" />
            </div>)}
            {galat && <p role="alert" className="rounded-xl bg-red-100 p-3 text-center text-sm text-red-900">{galat}</p>}
            <button type="submit" disabled={proses} className="mx-auto mt-7 flex disabled:opacity-60 min-h-16 w-[88%] items-center justify-center gap-4 rounded-[22px] bg-[#0b285f] px-8 text-xl font-semibold text-white shadow-lg shadow-blue-950/15 transition-colors hover:bg-[#1b4383] focus-visible:ring-2 focus-visible:ring-amber-600 focus-visible:ring-offset-4"><Icon name="arrow" className="h-7 w-7" /> {proses ? 'Memeriksa…' : 'Login'}</button>
            <p className="pt-4 text-center text-sm leading-6 text-slate-600"><button type="button" onClick={onCustomer} className="min-h-11 rounded px-2 text-[#173f83] underline underline-offset-4 hover:text-[#78602c] focus-visible:ring-2 focus-visible:ring-blue-700">khusus pelanggan : mengecek status servis pelanggan</button></p>
          </form>
        </section>
      </main>
    </div>
  );
}

const rupiah = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);

function TransactionHistory({ transactions, onAdd, onDelete }: { transactions: Transaction[]; onAdd: () => void; onDelete: (id: string) => Promise<void> }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('Semua status');
  const [date, setDate] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState('');
  async function handleDelete(item: Transaction) {
    if (!window.confirm(`Hapus transaksi ${item.id} (${item.plate})?`)) return;
    setDeleteError('');
    try { await onDelete(item.id); } catch (error) { setDeleteError(pesanDariError(error)); }
  }
  const filtered = transactions.filter(item =>
    `${item.name} ${item.plate} ${item.service} ${item.id}`.toLowerCase().includes(query.toLowerCase())
    && (filter === 'Semua status' || item.status === filter)
    && (!date || item.date.slice(0, 10) === date));
  const total = filtered.reduce((sum, item) => sum + (item.price ?? 0), 0);
  return <div className="relative space-y-6">
    <div className="grid gap-4 sm:grid-cols-3">
      {[
        { label: 'Transaksi ditampilkan', value: String(filtered.length), icon: 'grid' as IconName },
        { label: 'Servis selesai', value: String(filtered.filter(item => item.status === 'Selesai').length), icon: 'shield' as IconName },
        { label: 'Total biaya tercatat', value: rupiah(total), icon: 'wrench' as IconName },
      ].map(card => <div key={card.label} className="min-w-0 rounded-2xl border border-[#dce2ec] bg-white p-5"><div className="mb-4 flex items-center justify-between gap-2"><p className="text-sm text-slate-600">{card.label}</p><Icon name={card.icon} /></div><p className="break-words text-2xl font-bold">{card.value}</p></div>)}
    </div>
    <section className="overflow-hidden rounded-2xl border border-[#dce2ec] bg-white shadow-xl shadow-blue-950/5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 p-6">
        <div><h2 className="text-lg font-semibold">Daftar transaksi servis</h2><p className="mt-1 text-sm text-slate-600">Dibuat saat work order disimpan. Transaksi lama tetap ditampilkan.</p></div>
        <button onClick={onAdd} className="min-h-11 rounded-xl bg-[#122d68] px-4 text-sm font-semibold text-white focus-visible:ring-2 focus-visible:ring-amber-600">+ Work order baru</button>
      </div>
      <div className="grid gap-3 p-6 lg:grid-cols-[1fr_180px_165px]">
        <input aria-label="Cari transaksi" value={query} onChange={e => setQuery(e.target.value)} placeholder="Cari pelanggan, plat, atau servis…" className="min-h-12 min-w-0 rounded-lg border border-slate-300 px-3 text-sm focus-visible:ring-2 focus-visible:ring-blue-700" />
        <select aria-label="Filter status servis" value={filter} onChange={e => setFilter(e.target.value)} className="min-h-12 min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-sm focus-visible:ring-2 focus-visible:ring-blue-700">{['Semua status', 'Menunggu', 'Sedang diproses', 'Selesai'].map(option => <option key={option}>{option}</option>)}</select>
        <input aria-label="Filter tanggal transaksi (UTC)" type="date" value={date} onChange={e => setDate(e.target.value)} className="min-h-12 min-w-0 rounded-lg border border-slate-300 px-3 text-sm focus-visible:ring-2 focus-visible:ring-blue-700" />
      </div>
      {deleteError && <p role="alert" className="mx-6 mb-4 rounded-lg bg-red-100 p-3 text-sm text-red-900">{deleteError}</p>}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-y border-slate-200 bg-[#f4f6fb] text-slate-600"><tr>{['Transaksi / Tanggal', 'Pelanggan / Plat', 'Jenis servis', 'Biaya', 'Status', 'Aksi'].map(label => <th key={label} scope="col" className="px-5 py-4 font-medium">{label}</th>)}</tr></thead>
          <tbody>{filtered.slice().reverse().map(item => <TransactionRow key={item.id} item={item} expanded={expanded === item.id} onToggle={() => setExpanded(expanded === item.id ? null : item.id)} onDelete={() => handleDelete(item)} />)}</tbody>
        </table>
      </div>
      {!filtered.length && <div className="px-6 py-14 text-center"><Icon name="grid" className="mx-auto mb-4 h-10 w-10 text-[#355583]" /><h3 className="font-semibold">{transactions.length ? 'Tidak ada transaksi yang cocok' : 'Belum ada transaksi'}</h3><p className="mt-2 text-sm text-slate-600">{transactions.length ? 'Ubah pencarian atau filter untuk melihat transaksi lainnya.' : 'Daftarkan pelanggan, lalu pilih jasa di Work Order untuk membuat transaksi.'}</p></div>}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-6 py-4 text-sm text-slate-600"><span>{filtered.length} dari {transactions.length} transaksi</span><button onClick={() => { setQuery(''); setFilter('Semua status'); setDate(''); }} className="min-h-11 rounded px-3 font-medium text-[#173f83] underline focus-visible:ring-2 focus-visible:ring-blue-700">Reset filter</button></div>
    </section>
    <p className="text-sm leading-6 text-slate-600">Catatan servis, bukan bukti pembayaran. Status mengikuti antrean montir. Total tidak termasuk transaksi tanpa harga tercatat. Filter tanggal menggunakan UTC.</p>
  </div>;
}

function TransactionRow({ item, expanded, onToggle, onDelete }: { item: Transaction; expanded: boolean; onToggle: () => void; onDelete: () => void }) {
  return <>
    <tr className="border-b border-slate-100">
      <td className="px-5 py-5"><p className="font-semibold">{item.id}</p><p className="mt-1 text-slate-600">{Number.isNaN(Date.parse(item.date)) ? 'Tanggal tidak tersedia' : new Date(item.date).toLocaleDateString('id-ID', { timeZone: 'UTC' })}</p></td>
      <td className="px-5 py-5"><p className="font-medium">{item.name}</p><p className="mt-1 text-slate-600">{item.plate}</p></td>
      <td className="px-5 py-5">{item.service}</td><td className="whitespace-nowrap px-5 py-5 font-medium">{item.price === null ? 'Belum tercatat' : rupiah(item.price)}</td>
      <td className="px-5 py-5"><span className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold ${item.status === 'Selesai' ? 'bg-green-100 text-green-800' : item.status === 'Sedang diproses' ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-700'}`}>{item.status}</span></td>
      <td className="px-5 py-5"><div className="flex flex-wrap items-center gap-2"><button aria-expanded={expanded} onClick={onToggle} className="min-h-11 rounded-lg border border-slate-300 px-3 font-medium focus-visible:ring-2 focus-visible:ring-blue-700">{expanded ? 'Tutup' : 'Lihat'}</button><button type="button" onClick={onDelete} aria-label={`Hapus transaksi ${item.id}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 font-medium text-red-700 hover:bg-red-50 focus-visible:ring-2 focus-visible:ring-red-600"><Icon name="trash" className="h-4 w-4" /> Hapus</button></div></td>
    </tr>
    {expanded && <tr><td colSpan={6} className="border-b border-slate-200 bg-[#f6f8fc] px-5 py-5"><div className="flex flex-wrap gap-x-12 gap-y-3 text-sm"><p><span className="text-slate-600">Montir: </span>{item.mechanic}</p><p><span className="text-slate-600">Waktu pencatatan: </span>{item.date}</p><p><span className="text-slate-600">Pembayaran: </span>Belum dilacak</p><button type="button" onClick={() => cetakNota(item)} className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 font-medium focus-visible:ring-2 focus-visible:ring-blue-700">Cetak nota</button></div></td></tr>}
  </>;
}

function WorkOrder({ customers, catalog, montir, onSave }: {
  customers: PelangganDto[]; catalog: LayananDto[]; montir: MontirDto[];
  onSave: (pelangganId: number, montirId: string, layananIds: number[]) => Promise<void>;
}) {
  const [vehicle, setVehicle] = useState('');
  const [mechanic, setMechanic] = useState('');
  const [items, setItems] = useState<number[]>([]);
  const [message, setMessage] = useState('');
  const selected = vehicle === '' ? undefined : customers[Number(vehicle)];
  const available = catalog.filter(entry => selected !== undefined && (entry.jenis === 'Semua' || entry.jenis === selected.jenis));
  const hargaDari = (id: number) => catalog.find(entry => entry.id === id)?.harga ?? 0;
  const total = items.reduce((sum, id) => sum + hargaDari(id), 0); // hanya perkiraan; total resmi dihitung server
  const aktif = montir.find(m => m.id === mechanic)?.aktif ?? 0;
  const namaMontir = montir.find(m => m.id === mechanic)?.nama ?? '';
  const control = 'min-h-12 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus-visible:ring-2 focus-visible:ring-blue-700';
  return <form onSubmit={async e => {
    e.preventDefault();
    try {
      if (!selected || !items.length || !mechanic) throw new ApiError('Pilih kendaraan, montir, dan minimal satu layanan.', 422);
      await onSave(selected.id, mechanic, items);
      setItems([]); setVehicle(''); setMechanic('');
      setMessage('Work order tersimpan dan masuk antrean montir.');
    } catch (error) { setMessage(pesanDariError(error)); }
  }} className="relative space-y-6 rounded-2xl border border-[#dce2ec] bg-white p-6 shadow-xl shadow-blue-950/5 lg:p-8">
    <div><h2 className="text-lg font-semibold">Work order baru</h2><p className="mt-1 text-sm text-slate-600">Adaptasi alur lampiran · pilih kendaraan yang sudah terdaftar.</p></div>
    <div className="grid gap-5 lg:grid-cols-2">
      <label className="space-y-2 text-sm font-medium"><span>Kendaraan pelanggan</span><select required value={vehicle} onChange={e => { setVehicle(e.target.value); setItems([]); }} className={control}><option value="">Pilih kendaraan</option>{customers.map((entry, index) => <option key={entry.id} value={index}>{entry.plat} · {entry.nama}</option>)}</select></label>
      <label className="space-y-2 text-sm font-medium"><span>Montir yang diminta</span><select required value={mechanic} onChange={e => setMechanic(e.target.value)} className={control}><option value="">Pilih montir</option>{montir.map(m => <option key={m.id} value={m.id}>{m.nama}</option>)}</select></label>
    </div>
    {mechanic && <p className="rounded-lg bg-blue-50 p-3 text-sm text-[#224471]">{aktif} kendaraan aktif pada {namaMontir}. {aktif > 0 ? 'Work order baru akan menunggu antrean.' : 'Work order baru akan langsung diproses.'}</p>}
    <fieldset><legend className="mb-3 font-semibold">Tambah jasa / sparepart</legend><div className="grid gap-3 lg:grid-cols-2">{available.map(entry => <label key={entry.id} className="flex min-h-16 cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-4 text-sm"><input type="checkbox" checked={items.includes(entry.id)} onChange={() => setItems(items.includes(entry.id) ? items.filter(item => item !== entry.id) : [...items, entry.id])} className="h-5 w-5 shrink-0 accent-[#122d68] focus-visible:ring-2 focus-visible:ring-blue-700" /><span className="min-w-0 flex-1"><span className="block font-medium">{entry.nama}</span><span className="mt-1 block text-xs text-slate-600">{entry.kategori} · {entry.jenis}</span></span><span className="font-semibold">{rupiah(entry.harga)}</span></label>)}</div>{!available.length && <p className="rounded-xl bg-slate-50 p-5 text-sm text-slate-600">{vehicle === '' ? 'Pilih kendaraan untuk melihat layanan yang sesuai.' : 'Belum ada layanan yang sesuai. Tambahkan di menu Jenis Servis.'}</p>}</fieldset>
    <div className="border-t border-slate-200 pt-5"><h3 className="font-semibold">Rincian biaya</h3>{items.map(id => <div key={id} className="flex items-center justify-between gap-3 border-b border-slate-100 py-2 text-sm"><span>{catalog.find(entry => entry.id === id)?.nama}</span><span>{rupiah(hargaDari(id))}</span></div>)}<div className="mt-4 flex justify-between gap-3 text-lg font-bold"><span>Total · {items.length} item</span><span>{rupiah(total)}</span></div></div>
    <button className="min-h-12 rounded-xl bg-[#122d68] px-6 text-sm font-semibold text-white focus-visible:ring-2 focus-visible:ring-amber-600">Simpan & masukkan antrean</button>
    {message && <p role="status" className="rounded-lg bg-[#f1f4fa] p-4 text-sm">{message}</p>}
    <p className="text-xs text-slate-600">Total resmi dihitung server dari harga terbaru saat work order disimpan. Pembayaran belum dilacak.</p>
  </form>;
}

export default function App() {
  const [sesi, setSesi] = useState<SesiDto | null>(null);
  const [memulai, setMemulai] = useState(true);
  const [customerView, setCustomerView] = useState(false);
  const previewName = sesi?.nama ?? '';
  const mode = sesi ? (sesi.peran === 'Montir' ? 'mechanic' : sesi.peran === 'Kasir' ? 'cashier' : 'admin') : customerView ? 'customer' : 'login';
  const [queueNotice, setQueueNotice] = useState('');
  const [page, setPage] = useState(0);
  const [values, setValues] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState('');
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<DataMuat>(dataKosong);
  const [memuat, setMemuat] = useState(true);
  const [galatMuat, setGalatMuat] = useState('');
  // Memulihkan sesi login yang masih berlaku saat halaman dibuka.
  useEffect(() => {
    layananBengkel.pulihkanSesi()
      .then(s => { if (s) { setSesi(s); setPage(s.peran === 'Kasir' ? 1 : 0); } })
      .catch(error => setGalatMuat(pesanDariError(error)))
      .finally(() => setMemulai(false));
  }, []);
  // Data dimuat dari API sesuai peran setiap sesi / revision berubah.
  useEffect(() => {
    if (memulai) return;
    let batal = false;
    layananBengkel.muat(sesi?.peran ?? null, customerView)
      .then(hasil => { if (!batal) { setData(hasil); setGalatMuat(''); } })
      .catch(error => {
        if (batal) return;
        setGalatMuat(pesanDariError(error));
        if (error instanceof ApiError && error.kode === 401) { setSesi(null); setData(dataKosong); }
      })
      .finally(() => { if (!batal) setMemuat(false); });
    return () => { batal = true; };
  }, [revision, sesi, customerView, memulai]);
  // Halaman pelanggan/montir menyegarkan antrean tiap 10 detik (perubahan dari perangkat lain).
  useEffect(() => {
    if (mode !== 'customer' && mode !== 'mechanic') return;
    const timer = setInterval(() => setRevision(r => r + 1), 10000);
    return () => clearInterval(timer);
  }, [mode]);
  const transactions: Transaction[] = data.transaksi;
  const current = pages[page];
  const currentFields = fields[page] || [];
  async function login(username: string, password: string) {
    const masuk = await layananBengkel.login(username, password);
    setSesi(masuk); setPage(masuk.peran === 'Kasir' ? 1 : 0); setValues({}); setNotice(''); setGalatMuat('');
  }
  function logout() {
    layananBengkel.logout();
    setSesi(null); setCustomerView(false); setValues({}); setNotice(''); setQueueNotice(''); setPage(0); setData(dataKosong); setGalatMuat('');
  }
  async function addWorkOrder(pelangganId: number, montirId: string, layananIds: number[]) {
    await layananBengkel.buatWorkOrder(pelangganId, montirId, layananIds); // melempar ApiError bila gagal
    setRevision(r => r + 1);
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (mode === 'cashier' && page !== 1) {
      setNotice('Kasir hanya dapat menyimpan data pelanggan dan membuat Work Order.');
      return;
    }
    try {
      if (page === 0) await layananBengkel.tambahPetugas({ username: values['Username'] ?? '', password: values['Password'] ?? '', nama: values['Nama lengkap'] ?? '', umur: Number(values['Umur']), telepon: values['No. telepon'] ?? '', peran: values['Role'] ?? '' });
      else if (page === 1) await layananBengkel.tambahPelanggan({ nama: values['Nama lengkap'] ?? '', telepon: values['No. telepon'] ?? '', jenis: values['Jenis kendaraan'] ?? '', merek: values['Merek kendaraan'] ?? '', spek: values['Spek kendaraan'] ?? '', plat: values['Plat kendaraan'] ?? '' });
      else await layananBengkel.tambahLayanan({ nama: values['Nama servis'] ?? '', jenis: values['Jenis kendaraan'] ?? '', kategori: values['Kategori'] ?? '', harga: Number(values['Harga']) });
      setRevision(r => r + 1);
      setNotice(page === 1 ? 'Pelanggan dan kendaraan terdaftar. Lanjutkan ke Work Order untuk memilih jasa dan memasukkan antrean.' : page === 0 ? 'Akun petugas dibuat. Petugas dapat login dengan username dan password tersebut.' : 'Data berhasil disimpan.');
      setValues({});
    } catch (error) { setNotice(pesanDariError(error)); }
  }
  async function complete(id: string) {
    try {
      await layananBengkel.selesaikan(id);
      setRevision(r => r + 1);
      setQueueNotice('');
    } catch (error) { setQueueNotice(pesanDariError(error)); }
  }
  async function removeWorkOrder(id: string) {
    try {
      await layananBengkel.hapusWorkOrder(id);
      setRevision(r => r + 1);
      setQueueNotice('');
    } catch (error) { setQueueNotice(pesanDariError(error)); }
  }
  async function removeTransaction(id: string) {
    await layananBengkel.hapusWorkOrder(id);
    setRevision(r => r + 1);
  }
  async function removePelanggan(id: number) {
    try {
      await layananBengkel.hapusPelanggan(id);
      setRevision(r => r + 1);
      setNotice('Data pelanggan berhasil dihapus.');
    } catch (error) { setNotice(pesanDariError(error)); }
  }
  const banner = galatMuat ? <p role="alert" className="fixed bottom-5 left-5 right-5 z-50 rounded-xl bg-red-100 p-4 text-sm text-red-900">{galatMuat}</p> : null;
  if (memulai) return <div className="grid min-h-screen place-items-center bg-[#eef3ff] font-sans text-sm text-[#0b285f]">Memuat…</div>;
  if (mode === 'login') return <><LoginPage onCustomer={() => setCustomerView(true)} onLogin={login} />{banner}</>;
  if (mode === 'customer' || mode === 'mechanic') return <>
    <ServicePage customer={mode === 'customer'} name={previewName} tugas={data.tugas} onCek={plat => layananBengkel.cekPlat(plat)} onComplete={complete} onDelete={mode === 'mechanic' ? removeWorkOrder : undefined} onBack={() => mode === 'customer' ? setCustomerView(false) : logout()} />
    {banner}
    {queueNotice && <p role="alert" className="fixed bottom-5 left-5 right-5 rounded-xl bg-red-100 p-4 text-sm text-red-900">{queueNotice}</p>}
  </>;
  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f4f6fa] font-sans text-[#142b51] md:flex">
      {banner}
      <aside className="relative flex shrink-0 flex-col overflow-hidden bg-[#102757] px-5 py-7 text-white md:min-h-screen md:w-64 lg:w-[272px] md:px-6 md:py-10">
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 -left-28 h-80 w-80 rotate-[-42deg] border-[25px] border-[#193977]" />
        <div aria-hidden="true" className="absolute -bottom-28 left-14 h-80 w-3 rotate-45 bg-gradient-to-b from-[#d8b866] via-[#f2dfac] to-[#b38b3d]" />
        <a href="#" aria-label="Bengkel beranda" className="relative flex items-center gap-3 md:flex-col md:gap-4">
          <span className="relative grid h-12 w-12 place-items-center md:h-20 md:w-20"><Icon name="gear" className="absolute h-full w-full" /><span className="rounded-full bg-[#102757] p-2"><Icon name="wrench" className="h-6 w-6 md:h-10 md:w-10" /></span></span>
          <div className="text-center"><div className="font-serif text-3xl font-bold tracking-wide md:text-4xl">BENGKEL</div><div className="mt-2 h-1 rounded-full bg-gradient-to-r from-[#b38b3d] via-[#f1d99b] to-[#b38b3d]" /><p className="mt-3 hidden text-xs tracking-[0.22em] text-slate-300 md:block">WORKSHOP MANAGEMENT</p></div>
        </a>
        <div className="relative mt-8 md:mt-16">
          <p className="mb-4 hidden px-4 text-xs font-medium tracking-[0.17em] text-slate-300 md:block">MENU UTAMA</p>
          <nav className="grid grid-cols-2 gap-2 md:flex md:flex-col">
            {pages.map((item, i) => ({ item, i }))
              .filter(({ i }) => mode !== 'cashier' || [1, 3, 4].includes(i))
              .map(({ item, i }) => <button key={item.title} onClick={() => { setPage(i); setValues({}); setNotice(''); }}
              aria-current={page === i ? 'page' : undefined}
              className={`flex min-h-13 flex-1 items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition-colors focus-visible:ring-2 focus-visible:ring-amber-300 md:px-4 ${page === i ? 'bg-[#274b91] text-white shadow-lg shadow-blue-950/20' : 'text-slate-200 hover:bg-[#1b3970]'}`}>
              <Icon name={item.icon} /><span>{item.title}</span>{page === i && <span className="ml-auto hidden h-1.5 w-1.5 rounded-full bg-[#e4c477] md:block" />}
            </button>)}
          </nav>
        </div>
        <div className="relative mt-auto hidden pt-24 md:block">
          <div className="flex items-center gap-3 border-t border-white/15 pt-6"><div className="grid h-10 w-10 place-items-center rounded-full bg-[#29477a] text-sm font-semibold">{previewName.slice(0, 2).toUpperCase()}</div><div className="min-w-0"><p className="truncate text-sm font-medium">{previewName}</p><p className="mt-0.5 text-xs text-slate-300">{sesi?.peran}</p></div></div>
        </div>
      </aside>

      <main className="relative min-w-0 flex-1">
        <header className="flex h-20 items-center justify-between border-b border-slate-200 bg-white/80 px-6 lg:px-12">
          <p className="text-sm text-slate-600">Manajemen Bengkel <span className="mx-3 text-slate-500">/</span><span className="font-medium text-[#142b51]">{current.title}</span></p>
          <button type="button" onClick={logout} className="min-h-11 shrink-0 rounded-lg border border-slate-200 px-4 text-sm font-medium text-[#163368] hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-blue-700">Keluar</button>
        </header>
        <div className="relative mx-auto max-w-[1180px] px-6 pb-8 pt-9 lg:px-12 lg:pt-11">
          <Icon name="gear" className="pointer-events-none absolute -right-12 top-5 h-56 w-56 text-[#e5eaf3]" />
          <div className="relative mb-8 flex items-center gap-5">
            <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-[#142e66] text-white shadow-lg shadow-blue-950/10"><Icon name={current.icon} className="h-8 w-8" /></div>
            <div><p className="mb-1 text-xs font-semibold tracking-[0.16em] text-[#78602c]">ADMINISTRASI</p><h1 className="text-3xl font-bold tracking-tight lg:text-4xl">{current.title}</h1><div className="mt-3 h-1 w-32 rounded-full bg-gradient-to-r from-[#b58e3d] to-[#e5cf99]" /></div>
          </div>
          {page === 4 ? <WorkOrder customers={data.pelanggan} catalog={data.layanan} montir={data.montir} onSave={addWorkOrder} /> : page === 3 ? <TransactionHistory transactions={transactions} onAdd={() => { setPage(4); setValues({}); setNotice(''); }} onDelete={removeTransaction} /> : <><section className="relative overflow-hidden rounded-2xl border border-[#dce2ec] bg-white shadow-[0_8px_40px_-16px_#19366525]">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-6 lg:px-8">
              <div><h2 className="text-lg font-semibold">Informasi {page === 0 ? 'petugas' : page === 1 ? 'pelanggan' : 'servis'}</h2><p className="mt-1 text-sm text-slate-600">{current.description}</p></div>
              <span className="hidden rounded-lg bg-[#f1f4f9] px-3 py-1.5 text-xs font-medium text-slate-600 lg:block">Entri baru</span>
            </div>
            <form onSubmit={save} className="px-6 pb-5 pt-7 lg:px-8">
              <div className="space-y-5">
                {currentFields.map(field => <div key={`${page}-${field.label}`} className="grid items-center gap-2 lg:grid-cols-[215px_1fr]">
                  <label htmlFor={field.label} className="flex items-center gap-3 text-sm font-medium"><span className="grid h-9 w-9 place-items-center rounded-lg bg-[#f1f4f9] text-[#355583]"><Icon name={field.icon} className="h-[18px] w-[18px]" /></span>{field.label}<span className="text-[#936e26]">*</span></label>
                  {field.options ? <select id={field.label} required value={values[field.label] || ''} onChange={e => setValues({ ...values, [field.label]: e.target.value })} className="min-h-12 w-full rounded-lg border border-[#d8deea] bg-[#fcfdff] px-4 text-sm text-slate-600 outline-none focus:border-[#476db0] focus:ring-2 focus:ring-blue-100"><option value="" disabled>{field.placeholder}</option>{field.options.map(o => <option key={o}>{o}</option>)}</select>
                    : <input id={field.label} required type={field.type || 'text'} min={field.type === 'number' ? 0 : undefined} autoComplete={field.type === 'password' ? 'new-password' : 'off'} value={values[field.label] || ''} onChange={e => setValues({ ...values, [field.label]: e.target.value })} placeholder={field.placeholder} className="min-h-12 w-full rounded-lg border border-[#d8deea] bg-[#fcfdff] px-4 text-sm placeholder:text-slate-500 outline-none focus:border-[#476db0] focus:ring-2 focus:ring-blue-100" />}
                </div>)}
                {page === 1 && (
                  <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-[#224471] lg:ml-[215px]">
                    <p>Pilihan jenis servis ada di Work Order, bagian Tambah jasa / sparepart. Simpan data pelanggan terlebih dahulu.</p>
                    <button type="button" onClick={() => { setPage(4); setValues({}); setNotice(''); }} className="mt-2 min-h-11 rounded-lg px-3 font-semibold underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-blue-700">Buka Work Order</button>
                  </div>
                )}
              </div>
              <div className="mt-7 border-t border-slate-100 pt-4 lg:ml-[215px]">
                <MagneticActions onReset={() => { setValues({}); setNotice('Formulir telah dikosongkan.'); }} />
                <p className="mt-2 text-xs text-slate-600">Dekatkan kursor ke tombol untuk merasakan efek magnetik.</p>
              </div>
              {notice && <p role="status" className="mt-5 rounded-lg bg-[#f0f4fa] p-3 text-sm text-[#224471]">{notice}</p>}
            </form>
          </section>
          {page === 1 && (
            <section className="relative mt-6 overflow-hidden rounded-2xl border border-[#dce2ec] bg-white shadow-[0_8px_40px_-16px_#19366525]">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 px-6 py-5 lg:px-8">
                <div><h2 className="text-lg font-semibold">Daftar pelanggan</h2><p className="mt-1 text-sm text-slate-600">Pelanggan dan kendaraan yang sudah terdaftar.</p></div>
                <span className="rounded-lg bg-[#f1f4f9] px-3 py-1.5 text-xs font-medium text-slate-600">{data.pelanggan.length} pelanggan</span>
              </div>
              {data.pelanggan.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-sm">
                    <thead className="border-b border-slate-200 bg-[#f4f6fb] text-slate-600">
                      <tr>{['Pelanggan', 'Kendaraan', 'Plat', 'Aksi'].map(label => <th key={label} scope="col" className="px-6 py-4 font-medium">{label}</th>)}</tr>
                    </thead>
                    <tbody>
                      {data.pelanggan.map(entry => (
                        <tr key={entry.id} className="border-b border-slate-100">
                          <td className="px-6 py-4"><p className="font-medium">{entry.nama}</p><p className="mt-0.5 text-xs text-slate-600">{entry.telepon || '-'}</p></td>
                          <td className="px-6 py-4"><p>{entry.jenis}{entry.merek ? ` · ${entry.merek}` : ''}</p>{entry.spek && <p className="mt-0.5 text-xs text-slate-600">{entry.spek}</p>}</td>
                          <td className="px-6 py-4 font-semibold tracking-wide">{entry.plat}</td>
                          <td className="px-6 py-4">
                            <button type="button" onClick={() => { if (window.confirm(`Hapus data pelanggan ${entry.nama} (${entry.plat})?`)) removePelanggan(entry.id); }} aria-label={`Hapus pelanggan ${entry.nama}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 font-medium text-red-700 hover:bg-red-50 focus-visible:ring-2 focus-visible:ring-red-600">
                              <Icon name="trash" className="h-4 w-4" /> Hapus
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="px-6 py-8 text-center text-sm text-slate-600">Belum ada data pelanggan terdaftar.</p>
              )}
            </section>
          )}</>}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-slate-600"><p className="flex items-center gap-2"><Icon name="shield" className="h-4 w-4" /> Data tersimpan di database Supabase lewat API server</p><p>{memuat ? 'Memuat data…' : `${data.pelanggan.length} pelanggan · ${transactions.length} transaksi`}</p></div>
          <footer className="mt-10 flex items-center justify-between border-t border-slate-200 pt-5 text-xs text-slate-600"><span>© {new Date().getFullYear()} Bengkel. All rights reserved.</span><span className="hidden sm:block">Sistem Manajemen Bengkel <span className="ml-2 rounded border border-slate-200 bg-white px-1.5 py-0.5">v1.0</span></span></footer>
        </div>
      </main>
    </div>
  );
}
