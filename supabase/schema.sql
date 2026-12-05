-- Jalankan di Supabase: SQL Editor > New query > Run (aman dijalankan ulang)

-- ========== Tabel ==========
create table if not exists public.entri (
  id         bigint generated always as identity primary key,
  data       jsonb not null,               -- catatan formulir: pelanggan / jenis servis / work order
  created_at timestamptz not null default now()
);
create table if not exists public.selesai (
  id         text primary key,             -- id tugas servis yang sudah diselesaikan
  created_at timestamptz not null default now()
);
create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  username   text not null unique,
  nama       text not null,
  telepon    text not null default '',
  umur       int,
  role       text not null check (role in ('Admin', 'Montir', 'Kasir')),
  created_at timestamptz not null default now()
);

alter table public.entri    enable row level security;
alter table public.selesai  enable row level security;
alter table public.profiles enable row level security;

-- ========== Fungsi bantu ==========
create or replace function public.peran() returns text
language sql security definer stable set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

-- Pembuat akun internal (tidak bisa dipanggil dari browser).
create or replace function public._buat_akun(
  p_username text, p_password text, p_nama text, p_telepon text, p_umur int, p_role text
) returns uuid
language plpgsql security definer set search_path = public, auth, extensions as $$
declare
  v_id    uuid := gen_random_uuid();
  v_user  text := lower(trim(p_username));
  v_email text;
begin
  if v_user !~ '^[a-z0-9_.-]{3,30}$' then
    raise exception 'Username harus 3-30 karakter: huruf kecil, angka, titik, strip, atau underscore.';
  end if;
  if length(coalesce(p_password, '')) < 6 then raise exception 'Password minimal 6 karakter.'; end if;
  if p_role not in ('Admin', 'Montir', 'Kasir') then raise exception 'Role tidak valid.'; end if;
  if coalesce(trim(p_nama), '') = '' then raise exception 'Nama lengkap wajib diisi.'; end if;
  if exists (select 1 from public.profiles where username = v_user) then raise exception 'Username sudah dipakai.'; end if;
  if p_role = 'Montir' and exists (
    select 1 from public.profiles where role = 'Montir' and lower(nama) = lower(trim(p_nama))
  ) then raise exception 'Nama montir sudah terdaftar.'; end if;

  v_email := v_user || '@bengkel.app';

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
    crypt(p_password, gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
  );
  insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id,
          jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true),
          'email', v_id::text, now(), now(), now());
  insert into public.profiles (id, username, nama, telepon, umur, role)
  values (v_id, v_user, trim(p_nama), coalesce(p_telepon, ''), p_umur, p_role);
  return v_id;
end $$;

-- Dipanggil aplikasi: hanya Admin yang boleh menambah petugas.
create or replace function public.buat_petugas(
  p_username text, p_password text, p_nama text, p_telepon text, p_umur int, p_role text
) returns uuid
language plpgsql security definer set search_path = public as $$
begin
  if public.peran() is distinct from 'Admin' then
    raise exception 'Hanya Admin yang dapat menambah petugas.' using errcode = '42501';
  end if;
  return public._buat_akun(p_username, p_password, p_nama, p_telepon, p_umur, p_role);
end $$;

-- Data antrean untuk halaman pelanggan (tanpa login): tanpa nama, telepon, dan harga.
create or replace function public.entri_publik() returns setof jsonb
language sql security definer stable set search_path = public as $$
  select jsonb_build_object(
    'section', data->>'section', 'Plat kendaraan', data->>'Plat kendaraan',
    'Jenis kendaraan', data->>'Jenis kendaraan', 'Pilih montir', data->>'Pilih montir',
    'Jenis servis', data->>'Jenis servis', 'savedAt', data->>'savedAt')
  from public.entri where data->>'section' = 'Data Pelanggan' order by id
$$;

revoke execute on function public._buat_akun(text, text, text, text, int, text) from public, anon, authenticated;
revoke execute on function public.buat_petugas(text, text, text, text, int, text) from public, anon;
revoke execute on function public.peran() from public, anon;
grant  execute on function public.buat_petugas(text, text, text, text, int, text) to authenticated;
grant  execute on function public.peran() to authenticated;
grant  execute on function public.entri_publik() to anon, authenticated;

-- ========== Hak akses + RLS ==========
revoke all on public.entri, public.selesai, public.profiles from anon, authenticated;
grant select, insert on public.entri   to authenticated;
grant select, insert on public.selesai to anon, authenticated;
grant select         on public.profiles to authenticated;

drop policy if exists "anon baca entri" on public.entri;
drop policy if exists "anon tambah entri" on public.entri;
drop policy if exists "anon baca selesai" on public.selesai;
drop policy if exists "anon tambah selesai" on public.selesai;
drop policy if exists "petugas baca entri" on public.entri;
drop policy if exists "petugas tambah entri" on public.entri;
drop policy if exists "semua baca selesai" on public.selesai;
drop policy if exists "montir tambah selesai" on public.selesai;
drop policy if exists "petugas baca profil" on public.profiles;

create policy "petugas baca entri" on public.entri for select to authenticated using (true);
-- Admin: semua. Kasir: hanya pelanggan & work order. Montir: tidak boleh menambah entri.
create policy "petugas tambah entri" on public.entri for insert to authenticated
  with check (public.peran() = 'Admin' or (public.peran() = 'Kasir' and data->>'section' = 'Data Pelanggan'));

create policy "semua baca selesai" on public.selesai for select to anon, authenticated using (true);
create policy "montir tambah selesai" on public.selesai for insert to authenticated
  with check (public.peran() in ('Admin', 'Montir'));

create policy "petugas baca profil" on public.profiles for select to authenticated using (true);

-- ========== Akun Admin awal ==========
select public._buat_akun('admin1', 'admin123', 'Administrator', '', null, 'Admin')
where not exists (select 1 from public.profiles where username = 'admin1');
