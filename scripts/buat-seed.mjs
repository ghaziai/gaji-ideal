// Membuat supabase/seed.sql dari CSV di data/ dan daftar referensi di bawah.
// Jalankan: node scripts/buat-seed.mjs
import fs from "node:fs";
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const rows = (f) => {
  const t = fs.readFileSync(f, "utf8").trim().split(/\r?\n/);
  const h = t.shift().split(",");
  return t.map((l) => {
    const c = l.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((x) => x.replace(/,$/, "").replace(/^"|"$/g, ""));
    return Object.fromEntries(h.map((k, i) => [k, c[i]]));
  });
};
const umk = rows("data/umk.csv");
const col = rows("data/biaya_hidup.csv");
const names = [...new Set(umk.map((r) => r.region_id))].sort();
const sectors = ["Keuangan", "Energi", "Barang Baku", "Konsumen Primer", "Konsumen Non-Primer", "Infrastruktur", "Teknologi", "Kesehatan", "Perindustrian", "Properti & Real Estat", "Transportasi & Logistik"];
const sectorCoef = [1.1, 1.12, 1.03, 1.0, 0.98, 1.05, 1.1, 1.04, 1.02, 1.03, 1.0];
const arr = (a) => "array[" + a.map(q).join(",") + "]";

// Semua koefisien dan bobot di bawah adalah ASUMSI awal; ubah lewat dashboard admin.
const levels = [["Magang", 0.8], ["Staf Junior", 1], ["Staf Senior", 1.25], ["Supervisor", 1.55], ["Manajer", 2.2]];
const experiences = [["<1 tahun", 1], ["1-2 tahun", 1.05], ["3-5 tahun", 1.15], ["6-10 tahun", 1.3], [">10 tahun", 1.45]];
const educations = [["SMA/SMK", 1], ["D1", 1.02], ["D2", 1.04], ["D3", 1.08], ["D4/S1", 1.18], ["S2", 1.35], ["S3", 1.55]];

// posisi | nomor sektor (1-11, * = semua) | koefisien
const positions = `Staf Administrasi|*|0.95
Staf Akuntansi|*|1.05
Staf Keuangan|*|1.08
Staf SDM (HRD)|*|1.05
Staf Pemasaran|*|1.03
Sales|*|1.00
Customer Service|*|0.97
IT Support|*|1.08
Staf Pengadaan|*|1.04
Staf Hukum|*|1.12
Resepsionis|*|0.93
Petugas Keamanan|*|0.92
Teller Bank|1|1.00
Account Officer|1|1.08
Analis Kredit|1|1.15
Analis Keuangan|1,7,10|1.20
Auditor|1,2,9|1.15
Aktuaris|1|1.35
Agen Asuransi|1|1.00
Teknisi Listrik|2,6,9,10|1.05
Operator Pembangkit|2,6|1.12
Insinyur Pertambangan/Migas|2,3|1.35
Petugas K3 (HSE)|2,3,6,9,11|1.15
Operator Produksi|3,4,5,8,9|0.97
Quality Control|3,4,5,8,9|1.05
Teknisi Mesin (Maintenance)|2,3,4,5,9,11|1.08
Insinyur Kimia/Proses|2,3,4,8|1.22
PPIC|3,4,5,9|1.10
Staf Gudang|3,4,5,8,9,11|0.96
Insinyur Industri|3,4,5,9|1.18
Teknolog Pangan|4|1.12
Staf Pertanian/Agronomi|3,4|1.03
Pramuniaga|4,5|0.92
Kasir|4,5,8|0.93
Supervisor Toko/Outlet|4,5|1.02
Juru Masak|5|1.00
Barista/Pramusaji|5|0.93
Staf Perhotelan|5,10|0.96
Desainer Produk/Fashion|5,9|1.05
Guru/Instruktur|5|1.00
Wartawan/Content Writer|5,7|1.02
Desainer Grafis|5,7,10|1.03
Digital Marketing|4,5,7,10|1.10
Insinyur Sipil|6,10|1.18
Drafter|6,9,10|1.03
Pengawas Lapangan|6,10|1.08
Quantity Surveyor|6,10|1.12
Teknisi Jaringan/Telekomunikasi|6,7|1.08
Programmer/Software Engineer|1,7,11|1.28
Data Analyst|1,4,7,11|1.22
UI/UX Designer|7|1.18
DevOps/System Administrator|1,7|1.30
Product Manager|7|1.35
Quality Assurance (Software)|7|1.12
Analis Keamanan Siber|1,7|1.32
Dokter Umum|8|1.80
Perawat|8|1.05
Bidan|8|1.00
Apoteker|8|1.30
Asisten Apoteker|8|0.98
Analis Laboratorium|3,4,8|1.05
Ahli Gizi|8|1.05
Radiografer|8|1.08
Medical Representative|8|1.08
Rekam Medis|8|0.98
Arsitek|10|1.18
Agen Properti|10|1.00
Estate Manager|10|1.15
Staf Logistik/Supply Chain|3,4,5,9,11|1.05
Pengemudi/Driver|4,5,9,11|0.97
Kurir|5,11|0.94
Operator Alat Berat/Forklift|3,6,9,11|1.03
Staf Ekspor-Impor|3,9,11|1.10
Dispatcher|11|1.02
Pelaut/Anak Buah Kapal|11|1.15`.split("\n").map((l) => l.split("|"));

// hard skill | posisi (* = semua) | bobot
const hard = `Microsoft Office|Staf Administrasi,Resepsionis,Staf SDM (HRD),Staf Pengadaan,Staf Gudang,Rekam Medis|0.02
Pengarsipan & Korespondensi|Staf Administrasi,Resepsionis,Rekam Medis|0.02
Akuntansi & Jurnal|Staf Akuntansi,Staf Keuangan,Auditor,Teller Bank,Kasir|0.04
Perpajakan (Brevet)|Staf Akuntansi,Staf Keuangan,Auditor|0.05
Software Akuntansi/ERP|Staf Akuntansi,Staf Keuangan,Staf Pengadaan,PPIC,Staf Gudang,Staf Logistik/Supply Chain|0.04
Analisis Laporan Keuangan|Staf Keuangan,Analis Keuangan,Analis Kredit,Account Officer,Auditor,Aktuaris|0.05
Pemodelan Keuangan|Analis Keuangan,Aktuaris,Analis Kredit,Product Manager|0.05
Manajemen Risiko|Analis Kredit,Analis Keuangan,Auditor,Aktuaris,Analis Keamanan Siber|0.05
Rekrutmen & Seleksi|Staf SDM (HRD)|0.03
Payroll & BPJS|Staf SDM (HRD),Staf Administrasi|0.03
Hubungan Industrial|Staf SDM (HRD),Staf Hukum|0.04
Perancangan Kontrak|Staf Hukum,Quantity Surveyor,Staf Pengadaan|0.05
Negosiasi Pemasok|Staf Pengadaan,Staf Ekspor-Impor|0.03
Teknik Penjualan|Sales,Agen Asuransi,Agen Properti,Medical Representative,Pramuniaga,Account Officer|0.03
CRM|Sales,Customer Service,Staf Pemasaran,Account Officer|0.03
Penanganan Keluhan|Customer Service,Resepsionis,Teller Bank|0.02
SEO & SEM|Digital Marketing,Staf Pemasaran,Wartawan/Content Writer|0.04
Iklan Digital (Meta/Google Ads)|Digital Marketing,Staf Pemasaran|0.04
Riset Pasar|Staf Pemasaran,Product Manager|0.03
Copywriting|Digital Marketing,Wartawan/Content Writer,Staf Pemasaran|0.03
Desain Grafis (Adobe/Figma)|Desainer Grafis,UI/UX Designer,Digital Marketing,Desainer Produk/Fashion|0.04
Video Editing|Desainer Grafis,Digital Marketing,Wartawan/Content Writer|0.03
Riset Pengguna & Prototyping|UI/UX Designer,Product Manager|0.04
JavaScript/TypeScript|Programmer/Software Engineer,Quality Assurance (Software)|0.05
Python|Programmer/Software Engineer,Data Analyst,DevOps/System Administrator|0.05
Java/Kotlin|Programmer/Software Engineer|0.05
PHP|Programmer/Software Engineer|0.03
SQL & Database|Programmer/Software Engineer,Data Analyst,IT Support,DevOps/System Administrator|0.04
Cloud (AWS/GCP/Azure)|Programmer/Software Engineer,DevOps/System Administrator,Analis Keamanan Siber|0.06
Docker & CI/CD|Programmer/Software Engineer,DevOps/System Administrator|0.05
Machine Learning|Data Analyst,Programmer/Software Engineer|0.06
Visualisasi Data (Power BI/Tableau)|Data Analyst,Analis Keuangan|0.04
Statistik|Data Analyst,Aktuaris,Quality Control|0.04
Pengujian Otomatis|Quality Assurance (Software)|0.04
Jaringan Komputer|IT Support,Teknisi Jaringan/Telekomunikasi,DevOps/System Administrator,Analis Keamanan Siber|0.04
Perbaikan Perangkat Keras|IT Support,Teknisi Jaringan/Telekomunikasi|0.02
Keamanan Informasi|Analis Keamanan Siber,DevOps/System Administrator|0.06
Fiber Optik|Teknisi Jaringan/Telekomunikasi|0.03
Instalasi Listrik|Teknisi Listrik,Operator Pembangkit|0.04
PLC & Otomasi|Teknisi Listrik,Teknisi Mesin (Maintenance),Operator Pembangkit,Insinyur Industri|0.05
Perawatan Mesin|Teknisi Mesin (Maintenance),Operator Produksi,Operator Pembangkit|0.03
Pengelasan|Teknisi Mesin (Maintenance),Operator Produksi|0.03
Sertifikat K3 Umum|Petugas K3 (HSE),Insinyur Pertambangan/Migas,Pengawas Lapangan,Operator Pembangkit|0.05
Lean Manufacturing/Six Sigma|Insinyur Industri,Quality Control,PPIC,Operator Produksi|0.05
ISO & Sistem Mutu|Quality Control,Petugas K3 (HSE),Insinyur Industri|0.04
Perencanaan Produksi|PPIC,Insinyur Industri|0.04
Simulasi Proses|Insinyur Kimia/Proses,Insinyur Pertambangan/Migas|0.05
Keamanan Pangan (HACCP)|Teknolog Pangan,Quality Control,Juru Masak,Ahli Gizi|0.04
Pengujian Laboratorium|Analis Laboratorium,Teknolog Pangan,Insinyur Kimia/Proses,Asisten Apoteker|0.03
Budidaya Tanaman|Staf Pertanian/Agronomi|0.03
Manajemen Stok|Staf Gudang,Supervisor Toko/Outlet,Pramuniaga,Staf Logistik/Supply Chain,Kasir|0.02
Pengoperasian Kasir (POS)|Kasir,Pramuniaga,Barista/Pramusaji,Supervisor Toko/Outlet|0.01
Memasak Profesional|Juru Masak|0.04
Meracik Kopi/Minuman|Barista/Pramusaji|0.02
Tata Graha & Front Office|Staf Perhotelan|0.03
Pedagogi & Penyusunan Materi|Guru/Instruktur|0.03
AutoCAD|Drafter,Insinyur Sipil,Arsitek,Desainer Produk/Fashion|0.03
BIM (Revit)|Drafter,Insinyur Sipil,Arsitek,Quantity Surveyor|0.05
Estimasi Biaya (RAB)|Quantity Surveyor,Insinyur Sipil,Pengawas Lapangan|0.04
Manajemen Proyek|Insinyur Sipil,Pengawas Lapangan,Product Manager,Estate Manager,Arsitek|0.05
STR (Surat Tanda Registrasi)|Dokter Umum,Perawat,Bidan,Apoteker,Asisten Apoteker,Radiografer,Ahli Gizi,Rekam Medis,Analis Laboratorium|0.04
BTCLS/ACLS|Dokter Umum,Perawat,Bidan|0.04
Farmakologi|Apoteker,Asisten Apoteker,Medical Representative|0.03
Pencitraan Radiologi|Radiografer|0.04
SIM B1/B2|Pengemudi/Driver,Operator Alat Berat/Forklift|0.03
SIO Alat Berat/Forklift|Operator Alat Berat/Forklift,Staf Gudang|0.04
Kepabeanan (PPJK)|Staf Ekspor-Impor,Staf Logistik/Supply Chain,Dispatcher|0.05
Perencanaan Rute|Dispatcher,Staf Logistik/Supply Chain,Kurir,Pengemudi/Driver|0.02
Sertifikat Pelaut (BST)|Pelaut/Anak Buah Kapal|0.05
Sertifikat Gada Pratama|Petugas Keamanan|0.03
Bahasa Inggris Profesional|*|0.05
Bahasa Mandarin|*|0.05`.split("\n").map((l) => l.split("|"));

const soft = ["Komunikasi", "Kerja Sama Tim", "Kepemimpinan", "Pemecahan Masalah", "Manajemen Waktu", "Ketelitian", "Adaptabilitas", "Berpikir Kritis", "Kreativitas", "Negosiasi", "Empati", "Inisiatif", "Pengambilan Keputusan", "Orientasi Pelayanan"];
const smk = ["Akuntansi dan Keuangan Lembaga", "Manajemen Perkantoran", "Pemasaran", "Teknik Komputer dan Jaringan", "Rekayasa Perangkat Lunak", "Desain Komunikasi Visual", "Teknik Pemesinan", "Teknik Pengelasan", "Teknik Kendaraan Ringan", "Teknik Sepeda Motor", "Teknik Instalasi Tenaga Listrik", "Teknik Elektronika Industri", "Desain Pemodelan dan Informasi Bangunan", "Kimia Industri", "Agribisnis Tanaman", "Agribisnis Pengolahan Hasil Pertanian", "Kuliner", "Perhotelan", "Tata Busana", "Layanan Penunjang Farmasi", "Asisten Keperawatan", "Teknik Logistik", "Nautika Kapal Niaga", "SMA (IPA/IPS/Bahasa)"];
const college = ["Akuntansi", "Manajemen", "Ekonomi Pembangunan", "Perbankan Syariah", "Ilmu Hukum", "Psikologi", "Ilmu Komunikasi", "Administrasi Bisnis", "Administrasi Publik", "Teknik Informatika", "Sistem Informasi", "Statistika", "Matematika", "Aktuaria", "Teknik Elektro", "Teknik Mesin", "Teknik Industri", "Teknik Sipil", "Teknik Kimia", "Teknik Lingkungan", "Teknik Perkapalan", "Teknik Pertambangan", "Teknik Perminyakan", "Arsitektur", "Perencanaan Wilayah dan Kota", "Desain Produk", "Pendidikan Dokter", "Keperawatan", "Kebidanan", "Farmasi", "Gizi", "Kesehatan Masyarakat", "Radiologi", "Teknologi Pangan", "Agroteknologi", "Peternakan", "Perikanan", "Pariwisata", "Sastra Inggris", "Pendidikan Bahasa dan Sastra Indonesia", "Pendidikan Guru Sekolah Dasar", "Logistik dan Rantai Pasok", "Hubungan Internasional", "Kimia", "Biologi"];

// nama | daerah | nomor sektor | cakupan | halaman Wikipedia
const companies = `Gudang Garam|Kota Kediri|4|nasional|Gudang_Garam
HM Sampoerna|Kota Surabaya|4|multinasional|HM_Sampoerna
Petrokimia Gresik|Kabupaten Gresik|3|nasional|Petrokimia_Gresik
Semen Gresik|Kabupaten Gresik|3|nasional|Semen_Gresik
Industri Kereta Api (INKA)|Kota Madiun|9|nasional|Industri_Kereta_Api
PAL Indonesia|Kota Surabaya|9|nasional|PAL_Indonesia
Dok & Perkapalan Surabaya|Kota Surabaya|9|nasional|Dok_&_Perkapalan_Surabaya
Boma Bisma Indra|Kota Surabaya|9|nasional|Boma_Bisma_Indra
Barata Indonesia|Kabupaten Gresik|9|nasional|Barata_Indonesia
Avia Avian|Kabupaten Sidoarjo|3|nasional|Avia_Avian
Sekar Laut|Kota Surabaya|4|nasional|Sekar_Laut
Sariguna Primatirta (Cleo)|Kabupaten Sidoarjo|4|nasional|Sariguna_Primatirta
Trias Sentosa|Kabupaten Sidoarjo|3|nasional|Trias_Sentosa
BISI International|Kota Surabaya|4|nasional|BISI_International
Saraswanti Anugerah Makmur|Kabupaten Sidoarjo|3|nasional|Saraswanti_Anugerah_Makmur
Greenfields|Kabupaten Malang|4|nasional|Greenfields
Mie Gacoan (Pesta Pora Abadi)|Kabupaten Malang|5|nasional|Mie_Gacoan
Maspion|Kota Surabaya|5|nasional|Maspion
Wings Surya|Kota Surabaya|4|nasional|Wings_(perusahaan)
Pakuwon Jati|Kota Surabaya|10|nasional|Pakuwon_Jati
Bank Jatim|Kota Surabaya|1|lokal|Bank_Jatim
Suparma|Kota Surabaya|3|nasional|Suparma
Kedawung Setia Industrial|Kota Surabaya|5|nasional|Kedawung_Setia_Industrial
Kedaung Indah Can|Kota Surabaya|5|nasional|Kedaung_Indah_Can
Alumindo Light Metal Industry|Kota Surabaya|3|nasional|Alumindo_Light_Metal_Industry
Betonjaya Manunggal|Kabupaten Gresik|3|nasional|Betonjaya_Manunggal
Langgeng Makmur Industri|Kabupaten Sidoarjo|5|nasional|Langgeng_Makmur_Industri
Superior Prima Sukses|Kota Surabaya|3|nasional|Superior_Prima_Sukses
Jasa Tirta I|Kota Malang|6|nasional|Jasa_Tirta_I
Garam (Persero)|Kota Surabaya|3|nasional|Garam_(perusahaan)
Dharma Lautan Utama|Kota Surabaya|11|nasional|Dharma_Lautan_Utama
Adiputro Wirasejati|Kota Malang|9|nasional|Adi_Putro
Harapan Jaya Prima|Kabupaten Tulungagung|11|lokal|Harapan_Jaya
Wismilak Inti Makmur|Kota Surabaya|4|nasional|Wismilak_Inti_Makmur
Jawa Pos Group|Kota Surabaya|5|nasional|Jawa_Pos_Group
Jawa Timur Park Group|Kota Batu|5|lokal|Jawa_Timur_Park_Group
Polygon Bikes (Insera Sena)|Kabupaten Sidoarjo|5|multinasional|Polygon_Bikes
Pelindo Terminal Petikemas|Kota Surabaya|11|nasional|Pelindo_Terminal_Petikemas
Semen Indonesia Logistik|Kabupaten Gresik|11|nasional|Semen_Indonesia_Logistik
Surabaya Industrial Estate Rungkut|Kota Surabaya|10|lokal|Surabaya_Industrial_Estate_Rungkut`.split("\n").map((l) => l.split("|"));
const wiki = (p) => "https://id.wikipedia.org/wiki/" + p;
const companyNote = "Lokasi dari Wikipedia; sektor, ukuran, cakupan = klasifikasi awal, perlu verifikasi";

let o = "-- Dibuat oleh scripts/buat-seed.mjs. Untuk database kosong.\nbegin;\n";
o += `insert into regions(name,type) select n, case when n like 'Kota %' then 'kota' else 'kabupaten' end from unnest(${arr(names)}) n;\n`;
o += `insert into sectors(name) select unnest(${arr(sectors)});\n`;
const ordered = (t, l) => (o += `insert into ${t}(name,ordinal) values ${l.map((x, i) => `(${q(x[0])},${i})`).join(",")};\n`);
ordered("job_levels", levels);
ordered("experience_levels", experiences);
ordered("education_levels", educations);
const sectorNames = (k) => (k === "*" ? sectors : k.split(",").map((i) => sectors[i - 1]));
o += `insert into positions(name,sector_ids)
select v.n, (select array_agg(s.id order by s.id) from sectors s where s.name = any(string_to_array(v.k,';')))
from (values ${positions.map((p) => `(${q(p[0])},${q(sectorNames(p[1]).join(";"))})`).join(",\n")}) v(n,k);\n`;
o += `insert into skills(name,kind,position_ids,weight)
select v.n,'hard', coalesce((select array_agg(p.id order by p.id) from positions p where p.name = any(string_to_array(nullif(v.k,'*'),','))),'{}'), v.w
from (values ${hard.map((p) => `(${q(p[0])},${q(p[1])},${p[2]})`).join(",\n")}) v(n,k,w);\n`;
o += `insert into skills(name,kind,weight) select n,'soft',0.01 from unnest(${arr(soft)}) n;\n`;
o += `insert into study_programs(name,category) select n,'SMK' from unnest(${arr(smk)}) n;\n`;
o += `insert into study_programs(name,category) select n,'Perguruan Tinggi' from unnest(${arr(college)}) n;\n`;
const coef = (factor, list) =>
  (o += `update coefficients c set value=v.x from (values ${list.map((l) => `(${q(l[0])},${l[1]})`).join(",")}) v(n,x) where c.factor=${q(factor)} and c.label=v.n;\n`);
coef("level", levels);
coef("pengalaman", experiences);
coef("pendidikan", educations);
coef("sektor", sectors.map((s, i) => [s, sectorCoef[i]]));
coef("posisi", positions.map((p) => [p[0], p[2]]));
const enums = [["ukuran", "mikro", "Mikro", 0.65], ["ukuran", "kecil", "Kecil", 0.85], ["ukuran", "menengah", "Menengah", 1], ["ukuran", "besar", "Besar", 1.15], ["cakupan", "lokal", "Lokal", 1], ["cakupan", "nasional", "Nasional", 1.06], ["cakupan", "multinasional", "Multinasional", 1.2], ["startup", "ya", "Start-up: Ya", 1.02], ["startup", "tidak", "Start-up: Tidak", 1], ["tipe_kerja", "onsite", "Onsite", 1], ["tipe_kerja", "hybrid", "Hybrid", 1], ["tipe_kerja", "remote", "Remote", 0.98]];
o += `insert into coefficients(factor,option_key,label,value) values ${enums.map((e) => `(${q(e[0])},${q(e[1])},${q(e[2])},${e[3]})`).join(",")};\n`;
o += "insert into settings(id) values (1);\n";
const orNull = (v) => (v ? q(v) : "null");
o += `insert into ump(year,effective_from,amount,source,source_url) values ${rows("data/ump.csv").map((r) => `(${r.year},${q(r.effective_from)},${r.amount},${orNull(r.source)},${orNull(r.source_url)})`).join(",")};\n`;
const u26 = umk.find((r) => r.year === "2026");
const u27 = umk.find((r) => r.year === "2027");
const amount = (n, y) => +umk.find((r) => r.region_id === n && r.year === y).amount;
o += `insert into umk(region_id,year,effective_from,amount,source,source_url)
select r.id,y.yr,make_date(y.yr,1,1),y.a,y.s,y.u from (values ${names.map((n) => `(${q(n)},${amount(n, "2026")},${amount(n, "2027")})`).join(",\n")}) v(n,a,b)
join regions r on r.name=v.n cross join lateral (values (2026,v.a::numeric,${q(u26.source)},${q(u26.source_url)}),(2027,v.b::numeric,${q(u27.source)},${q(u27.source_url)})) y(yr,a,s,u);\n`;
o += `insert into living_costs(region_id,year,effective_from,amount,source,source_url)
select r.id,2025,date '2025-03-01',v.a,${q(col[0].source)},${q(col[0].source_url)} from (values ${col.map((r) => `(${q(r.region_id)},${r.amount})`).join(",")}) v(n,a) join regions r on r.name=v.n;\n`;
o += `insert into companies(name,region_id,sector_id,size,scope,source,source_url)
select v.n,r.id,s.id,'besar',v.c,${q(companyNote)},v.u from (values ${companies.map((c) => `(${q(c[0])},${q(c[1])},${q(sectors[c[2] - 1])},${q(c[3])},${q(wiki(c[4]))})`).join(",\n")}) v(n,d,k,c,u) join regions r on r.name=v.d join sectors s on s.name=v.k;\n`;
o += "commit;\n";
fs.writeFileSync("supabase/seed.sql", o);
fs.writeFileSync(
  "data/perusahaan.csv",
  "name,region_id,sector_id,size,scope,is_startup,source,source_url\n" +
    companies.map((c) => [c[0], c[1], sectors[c[2] - 1], "besar", c[3], "tidak", `"${companyNote}"`, wiki(c[4])].join(",")).join("\n") + "\n",
);
console.log({ byte: o.length, posisi: positions.length, hard: hard.length, soft: soft.length, jurusan: smk.length + college.length, perusahaan: companies.length });
