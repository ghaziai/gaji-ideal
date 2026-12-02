# Sumber dan status data (diambil 2 Desember 2026)

| Berkas / tabel | Isi | Sumber | Status |
|---|---|---|---|
| `ump.csv` | UMP 2026 dan 2027 | 2027: Kepgub 100.3.3.1/757/013/2026 via Kompas. 2026: nilai dari dokumen kebutuhan | Nomor SK dan URL 2026 masih kosong |
| `umk.csv` | UMK 2026, 38 daerah | detikJatim (Kepgub 100.3.3.1/937/013/2025) | Satu sumber lengkap; cocokkan dengan salinan SK |
| `umk.csv` | UMK 2027, 38 daerah | Kominfo Jatim dan detikJatim (angka sama) | Nomor SK tertulis berbeda antarsumber |
| `biaya_hidup.csv` | Pengeluaran per kapita sebulan, 38 daerah | **BPS Provinsi Jawa Timur**, Statistik Pengeluaran untuk Konsumsi Rumah Tangga 2025, Tabel 2 (Susenas Maret 2025) | Resmi. Makanan + bukan makanan cocok dengan total di semua baris. Data 2026 belum terbit |
| `perusahaan.csv` | 40 perusahaan | Lokasi dari halaman Wikipedia Indonesia | Sektor, ukuran, cakupan adalah klasifikasi awal; belum mencakup UMKM |
| Posisi, hard/soft skill | 75 posisi, 72 hard skill, 14 soft skill | Disusun untuk aplikasi ini | Bukan data BPS; sesuaikan dengan SKKNI |
| Jurusan | 69 | Daftar umum SMK dan perguruan tinggi | Belum lengkap; acuan: Dapodik dan PDDikti. Tidak memengaruhi hasil |
| Koefisien dan bobot skill | Semua faktor | **Asumsi** | Tidak ada sumber resmi. Kalibrasi bila sudah ada data gaji |
| Data gaji | kosong | — | Isi lewat `template-data-gaji.csv`. Tidak ada angka yang dikarang |

Catatan: BPS (Sakernas) hanya menerbitkan rata-rata upah per kelompok (lapangan usaha, jenis pekerjaan, pendidikan), bukan per posisi,
sehingga tidak dipakai sebagai baris data gaji.

Dasar angka UMP/UMK adalah Keputusan Gubernur, bukan BPS.
