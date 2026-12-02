# Tahap 0: Rencana MVP Kalkulator Gaji Ideal Jawa Timur

Tanggal: 2 Desember 2026. Status: selesai dikerjakan, belum di-deploy. Dokumen ini adalah rencana awal; status data terkini ada di [data/SUMBER.md](../data/SUMBER.md).

## 1. Batas akurasi

- UMP dan UMK bisa akurat karena berasal dari keputusan resmi.
- Koefisien rumus dan bobot skill tidak punya sumber resmi. Nilai awal adalah **asumsi**, ditandai di dashboard. Faktor pendidikan dan sektor bisa dikalibrasi dari rasio upah Sakernas.
- Tidak ada baris data gaji yang dikarang. Neural network tetap nonaktif sampai ada minimal 300 data terverifikasi.
- Perkalian 9 faktor bisa menumpuk menjadi angka tinggi (misalnya Manajer, S3, pengalaman >10 tahun). Tinjau koefisien sebelum dipakai publik.

## 2. Arsitektur singkat

- Next.js App Router. Halaman `/` memanggil `POST /api/hitung`.
- Server membaca koefisien dan model memakai service role key. Anonim hanya `SELECT` pada tabel opsi.
- Rumus dan inferensi berupa fungsi TypeScript murni di `lib/engine/`. Inferensi menghitung forward pass dari bobot tersimpan, tanpa TensorFlow di server.
- TensorFlow.js hanya dimuat di tab Model (browser admin).
- Syarat aktivasi model dicek di database (trigger), bukan hanya di UI.
- Rate limit memakai penghitung di Postgres dengan kunci hash IP berumur pendek. Input form tidak disimpan.
- Pengujian memakai Supabase lokal (Docker).

## 3. Skema database

Definisi lengkap: [supabase/migrations/0001_schema.sql](../supabase/migrations/0001_schema.sql). Relasi banyak-ke-banyak disimpan sebagai array
(`positions.sector_ids`, `skills.position_ids`, `salary_data.skill_ids`) yang divalidasi trigger.

```mermaid
erDiagram
  regions ||--o{ umk : punya
  regions ||--o{ living_costs : punya
  regions ||--o{ companies : lokasi
  sectors ||--o{ companies : sektor
  sectors }o--o{ positions : "sector_ids"
  positions }o--o{ skills : "position_ids"
  regions ||--o{ salary_data : lokasi
  positions ||--o{ salary_data : posisi
  job_levels ||--o{ salary_data : level
  experience_levels ||--o{ salary_data : pengalaman
  education_levels ||--o{ salary_data : pendidikan
  study_programs |o--o{ salary_data : opsional
  companies |o--o{ salary_data : opsional
```

Tabel tanpa relasi: `ump`, `coefficients`, `settings`, `model_versions`, `admins`, `rate_limits`.
