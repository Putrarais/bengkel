-- Jalankan di Supabase: SQL Editor > New query > Run (aman dijalankan ulang)
-- Seluruh akses data lewat API di Vercel (service key). Browser TIDAK mengakses tabel ini langsung.

-- ========== Bersihkan skema versi lama (Supabase Auth + akses langsung dari browser) ==========
drop table if exists public.entri, public.selesai, public.profiles cascade;
drop function if exists public.buat_petugas(text, text, text, text, int, text) cascade;
drop function if exists public._buat_akun(text, text, text, text, int, text) cascade;
drop function if exists public.entri_publik() cascade;
drop function if exists public.peran() cascade;
delete from auth.users where email like '%@bengkel.app';

-- ========== Tabel ==========
create table if not exists public.petugas (
  id            uuid primary key default gen_random_uuid(),
  username      text not null unique check (username ~ '^[a-z0-9_.-]{3,30}$'),
  password_hash text not null,
  nama          text not null check (length(trim(nama)) > 0),
  telepon       text not null default '',
  umur          int check (umur is null or umur between 0 and 120),
  role          text not null check (role in ('Admin', 'Kasir', 'Montir')),
  dibuat        timestamptz not null default now()
);
-- Nama montir harus unik (antrean dikelompokkan per montir).
create unique index if not exists petugas_nama_montir_uq on public.petugas (lower(nama)) where role = 'Montir';

create table if not exists public.pelanggan (
  id              bigint generated always as identity primary key,
  nama            text not null check (length(trim(nama)) > 0),
  telepon         text not null default '',
  jenis_kendaraan text not null check (jenis_kendaraan in ('Motor', 'Mobil')),
  merek           text not null default '',
  spek            text not null default '',
  plat            text not null,
  plat_norm       text not null unique,      -- plat tanpa spasi & huruf besar: menjamin plat unik
  dibuat          timestamptz not null default now()
);

create table if not exists public.layanan (
  id              bigint generated always as identity primary key,
  nama            text not null check (length(trim(nama)) > 0),
  jenis_kendaraan text not null check (jenis_kendaraan in ('Motor', 'Mobil', 'Semua')),
  kategori        text not null check (kategori in ('Jasa', 'Sparepart')),
  harga           bigint not null check (harga >= 0),
  dibuat          timestamptz not null default now()
);

create table if not exists public.work_order (
  id            bigint generated always as identity primary key,
  pelanggan_id  bigint not null references public.pelanggan(id),
  petugas_id    uuid   not null references public.petugas(id),
  status        text   not null check (status in ('Proses', 'Pending', 'Selesai')),
  total         bigint not null check (total >= 0),
  rincian       jsonb  not null,             -- salinan nama/kategori/harga saat order dibuat
  dibuat        timestamptz not null default now(),
  selesai_pada  timestamptz
);
-- Setiap montir hanya boleh punya satu pekerjaan berstatus Proses.
create unique index if not exists work_order_satu_proses on public.work_order (petugas_id) where status = 'Proses';
create index if not exists work_order_status_idx on public.work_order (status, id);

-- ========== Keamanan ==========
-- RLS aktif tanpa policy = anon/authenticated ditolak total. Service key (server) melewati RLS.
alter table public.petugas    enable row level security;
alter table public.pelanggan  enable row level security;
alter table public.layanan    enable row level security;
alter table public.work_order enable row level security;
revoke all on public.petugas, public.pelanggan, public.layanan, public.work_order from anon, authenticated;

-- ========== Akun Admin awal (username: admin1, password: admin123 -> hash scrypt) ==========
insert into public.petugas (username, password_hash, nama, role)
values ('admin1', 'scrypt$f272dd676d009956794b1803015f287b$9d115fa65c25ba9a353a89fb85cd4d63993fbf31f84e17a53713d27c8a435ea25f2f550b67ca708ba9003a695e7bdb3f96d1358943743ef6db89dbd226d0dcf8', 'Administrator', 'Admin')
on conflict (username) do nothing;
