# Sistem Manajemen Bengkel (OOP + Supabase + Vercel)

## Struktur
- `src/domain/` — kelas OOP (Orang, Pelanggan, Mekanik, Kendaraan, Motor, Mobil, LayananServis, Bengkel, ...)
- `src/services/` — `BengkelService`, interface `Penyimpanan` dan `Autentikasi` beserta implementasi Supabase
- `supabase/schema.sql` — tabel, fungsi, RLS, dan akun Admin awal

## Menyambungkan Supabase
1. Buat project di https://supabase.com.
2. SQL Editor → New query → tempel isi `supabase/schema.sql` → Run (aman dijalankan ulang).
3. Project Settings → API: salin **Project URL** dan **anon public key**.
4. Salin `.env.example` ke `.env.local`, isi nilainya, lalu `npm install && npm run dev`.

## Login
- Admin awal: username `admin1`, password `admin123` (dibuat oleh `schema.sql`). **Ganti sebelum dipakai sungguhan.**
- Admin menambah Kasir dan Montir lewat menu **Data Petugas** (akun dibuat di Supabase Auth).
- Hak akses (dijaga RLS di database):
  - Admin: semua menu
  - Kasir: data pelanggan, riwayat transaksi, work order
  - Montir: antrean sendiri dan tombol Selesai
- Halaman pelanggan (cek status servis) tanpa login, hanya melihat plat, jenis kendaraan, montir, layanan, dan status.

## Deploy ke Vercel
1. Push ke GitHub (`.env.local` tidak ikut).
2. Vercel → Add New → Project → pilih repo (framework Vite terdeteksi).
3. Environment Variables: `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`.
4. Deploy. Setelah mengubah env, lakukan Redeploy.
