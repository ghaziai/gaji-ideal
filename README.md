# Kalkulator Gaji Ideal Jawa Timur

Perkiraan gaji ideal bulanan untuk pekerjaan di Jawa Timur. Publik tanpa login; admin mengelola data dan model.

**Stack:** Next.js (App Router, TypeScript), Tailwind CSS, shadcn/ui, Zod, Supabase (Postgres, Auth, RLS), TensorFlow.js.

## Menjalankan di komputer

Butuh Node.js 22 atau lebih baru.

```powershell
npm install
```

Salin `.env.example` menjadi `.env.local`, lalu isi tiga nilai dari Supabase (Project Settings > API Keys):

| Variabel | Keterangan |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL proyek |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | kunci publishable (aman untuk publik) |
| `SUPABASE_SERVICE_ROLE_KEY` | kunci secret / service_role. **Rahasia**, hanya server |

```powershell
npm run dev
```

## Database

Proyek Supabase `gaji-ideal-jatim` (region Singapura) sudah berisi skema dan data awal.

Untuk proyek baru yang masih kosong: jalankan `supabase/migrations/0001_schema.sql`, lalu `supabase/seed.sql`, di SQL Editor.
`seed.sql` dibuat ulang dari folder `data/` dengan `npm run seed`.

## Membuat akun admin (wajib, manual)

1. Supabase > **Authentication > Sign In / Providers**: matikan **Allow new users to sign up**.
2. **Authentication > Users > Add user**: isi email dan kata sandi kuat, centang *Auto Confirm User*.
3. **SQL Editor** (ganti emailnya):

```sql
insert into public.admins (user_id) select id from auth.users where email = 'ganti@contoh.com';
```

4. Masuk di `/admin/login`. Akun yang tidak ada di tabel `admins` ditolak.

## Mengisi data

- Setiap tab admin punya **Template**, **Impor CSV** (pratinjau dan laporan baris gagal), dan **Ekspor CSV**.
- Relasi pada CSV boleh ditulis dengan nama atau id; pilihan ganda dipisah `;`. Angka tanpa pemisah ribuan, desimal pakai titik.
- Baris dengan `id` akan diubah. Maksimal 1.000 baris per impor.
- UMK/UMP tahun baru: tambahkan dengan tanggal **Berlaku mulai**; aplikasi memilih otomatis (zona WIB). Data 2027 sudah dimuat dan aktif mulai 1 Januari 2027.
- Sumber dan status tiap data: [`data/SUMBER.md`](data/SUMBER.md). **Koefisien dan bobot skill masih asumsi**; tinjau di tab Koefisien dan Skill.
- Data contoh untuk pengembangan: `supabase/dummy.sql` (berlabel `is_sample`).

## Cara hitung

**Rumus dasar:** `UMK × posisi × level × pengalaman × pendidikan × sektor × ukuran × cakupan × start-up × tipe kerja × (1 + bonus skill)`.
Ukuran Menengah dan Besar tidak boleh di bawah UMK (bisa diatur). Rentang = ideal ± 15% (bisa diatur). Biaya hidup hanya pembanding.

**Neural network:** target `log(gaji / UMK tahun data)`, Dense 32 → Dropout 0,2 → Dense 16 → Dense 1, Adam, Huber, early stopping,
split 70/15/15 seed tetap. Dilatih di browser admin (tab Model). Aktivasi hanya bila data terverifikasi ≥ 300 (bisa diatur) dan
MAE < MAE rumus dasar; ditegakkan di database. Kategori yang belum dikenal model otomatis memakai rumus.
Bila koefisien diubah, latih ulang agar pembandingan MAE tetap relevan.

## Pemeriksaan

```powershell
npm run lint
```

```powershell
npm run typecheck
```

```powershell
npm test
```

```powershell
npm run build
```

Tes keamanan anonim (aplikasi harus sedang berjalan; atur `APP_URL` bila bukan `http://localhost:3000`):

```powershell
npm run test:e2e
```

Tes alur lengkap hanya untuk Supabase lokal (`npx supabase start`, butuh Docker; berikan tiga variabel dari `npx supabase status` dan `APP_URL`):

```powershell
npm run test:lokal
```

## Push ke GitHub

`.env.local` sudah diabaikan git. Buat repository **private**:

```powershell
git init -b main
```

```powershell
git add .
```

```powershell
git commit -m "MVP kalkulator gaji ideal Jawa Timur"
```

```powershell
gh repo create gaji-ideal-jatim --private --source . --push
```

## Deploy ke Vercel

1. [vercel.com/new](https://vercel.com/new) > impor repository `gaji-ideal-jatim` (preset Next.js).
2. Isi **Environment Variables**: tiga variabel di atas. `SUPABASE_SERVICE_ROLE_KEY` tanpa awalan `NEXT_PUBLIC_`.
3. Disarankan region fungsi **Singapore (sin1)** agar dekat dengan database.
4. Deploy, lalu uji: `$env:APP_URL="https://alamat-anda.vercel.app"; npm run test:e2e`

## Keamanan

- RLS pada semua tabel. Anonim hanya membaca opsi dropdown (bobot skill tidak termasuk) dan tidak bisa menulis.
- Halaman admin diperiksa di `proxy.ts`, di server (`requireAdmin`), dan oleh RLS.
- `/api/hitung`: validasi Zod, semua nilai dicek ke data referensi, batas 20 permintaan/menit per IP (hanya hash IP, disimpan sementara).
- Input pengunjung tidak disimpan. Data gaji tidak memuat nama atau identitas karyawan.
