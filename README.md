# Sistem Manajemen Bengkel — OOP, Vercel, Supabase

Arsitektur 3 lapis (sesuai proposal), seluruhnya TypeScript:

```
Browser (React + Tailwind)        Vercel (api/index.ts)                  Supabase PostgreSQL
 App ── LayananBengkel ── ApiClient ──POST /api──▶ BengkelApi ──▶ Repositori ──▶ SupabaseRest ──▶ PostgREST
        (kelas layanan)   (fetch JSON)             (aturan bisnis)  (interface)   (HTTP)
```

- `src/` — antarmuka. Browser tidak memegang kunci basis data; semua data lewat JSON ke `/api`.
- `api/index.ts` — fungsi Vercel, satu endpoint: `POST /api` dengan `{ "aksi": "...", "data": {...} }`.
- `server/BengkelApi.ts` — validasi, pembatasan rute per peran, hitung total biaya, antrean; hanya `handle()` yang publik.
- `server/domain/` — kelas OOP sesuai class diagram (Orang, Pelanggan, Mekanik, Kasir, Admin, Kendaraan, Motor, Mobil, LayananServis, Bengkel, ...).
- `server/SupabaseRest.ts` — pembungkus HTTP ke PostgREST. `server/SupabaseRepositori.ts` — implementasi `Repositori`.
- Exception: `InvalidArgumentException` (422), `RuntimeException` (500), dst., semua membawa kode HTTP dan dikirim sebagai JSON.
- `supabase/schema.sql` — tabel, kunci asing, constraint, indeks unik, RLS, dan akun admin awal.

## 1. Siapkan Supabase
1. SQL Editor → New query → tempel isi `supabase/schema.sql` → Run. Aman dijalankan ulang; skrip ini juga membersihkan skema versi lama.
2. Project Settings → API Keys: salin **Project URL** dan key **secret** (`sb_secret_...`) atau `service_role`.
   Key ini **rahasia**: hanya untuk server, jangan diberi awalan `VITE_`, jangan di-commit.

## 2. Jalankan lokal
1. Salin `.env.example` menjadi `.env.local` dan isi tiga variabel (`SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `AUTH_SECRET`).
2. `npm install` lalu `npm run dev` → http://localhost:8443. Server dev menjalankan `/api` yang sama dengan Vercel.

## 3. Login
- Admin awal: `admin1` / `admin123` (**ganti sebelum dipakai sungguhan**).
- Admin membuat Kasir dan Montir di menu **Data Petugas** (password disimpan sebagai hash scrypt).
- Hak akses (dicek di server, bukan hanya di tampilan):
  - Admin: semua menu.
  - Kasir: pelanggan, riwayat transaksi, work order.
  - Montir: antrean sendiri dan tombol Selesai.
- Pelanggan: cek status servis dengan plat nomor, tanpa login (plat di daftar antrean disamarkan).

## 4. Deploy ke Vercel
1. Push ke GitHub (`.env.local` tidak ikut).
2. Vercel → Add New → Project → pilih repo (framework Vite terdeteksi).
3. Settings → Environment Variables: `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `AUTH_SECRET`.
4. Deploy. Setelah mengubah env, lakukan Redeploy.
5. Opsional: set region fungsi ke dekat database (Settings → Functions → Function Region, mis. Seoul `icn1`) agar lebih cepat.

## Alur antrean
Work order baru langsung **Proses** bila montir kosong, selain itu **Pending** dengan nomor urut. Saat montir menekan **Selesai**,
pekerjaan Pending tertua otomatis menjadi **Proses**. Indeks unik di basis data menjamin satu montir hanya punya satu Proses.

## Catatan keamanan
RLS aktif tanpa policy sehingga key publik tidak bisa membaca tabel; hanya server (service key) yang bisa. Login belum memakai
pembatasan percobaan (rate limit); tambahkan bila dipakai di internet publik.
