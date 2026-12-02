import { cap, SCOPES, SIZES, WORK_TYPES } from "../constants";

export type Choice = { value: string; label: string };
export type Field = {
  name: string;
  label: string;
  type: "text" | "number" | "integer" | "date" | "bool" | "select" | "multi";
  required?: boolean;
  min?: number;
  max?: number;
  /** relasi ke tabel referensi (kolom label: name) */
  ref?: string;
  options?: Choice[];
  readOnly?: boolean;
  /** saring opsi relasi berdasarkan nilai field lain: opsi[prop] memuat nilai field */
  dependsOn?: { field: string; prop: "sector_ids" | "position_ids" };
};
export type Entity = {
  slug: string;
  title: string;
  table: string;
  fields: Field[];
  filters?: string[];
  defaultSort: string;
  /** kolom unik untuk impor tanpa id */
  conflict?: string;
  noCreate?: boolean;
  noActive?: boolean;
};

const opts = (list: readonly string[]) => list.map((v) => ({ value: v, label: cap(v) }));
const name: Field = { name: "name", label: "Nama", type: "text", required: true, max: 120 };
const region: Field = { name: "region_id", label: "Kabupaten/Kota", type: "select", ref: "regions", required: true };
const sector: Field = { name: "sector_id", label: "Sektor", type: "select", ref: "sectors", required: true };
const year: Field = { name: "year", label: "Tahun", type: "integer", required: true, min: 2000, max: 2100 };
const from: Field = { name: "effective_from", label: "Berlaku mulai", type: "date", required: true };
const amount: Field = { name: "amount", label: "Nilai (Rp)", type: "number", required: true, min: 1, max: 1e11 };
const source: Field = { name: "source", label: "Sumber", type: "text", max: 300 };
const sourceUrl: Field = { name: "source_url", label: "URL sumber", type: "text", max: 600 };
const size: Field = { name: "size", label: "Ukuran", type: "select", options: opts(SIZES), required: true };
const scope: Field = { name: "scope", label: "Cakupan", type: "select", options: opts(SCOPES), required: true };
const startup: Field = { name: "is_startup", label: "Start-up", type: "bool" };
const ordinal: Field = { name: "ordinal", label: "Urutan", type: "integer", required: true, min: 0, max: 100 };

export const FACTOR_OPTIONS: Choice[] = [
  ["posisi", "Posisi"], ["level", "Level jabatan"], ["pengalaman", "Pengalaman"], ["pendidikan", "Pendidikan"],
  ["sektor", "Sektor"], ["ukuran", "Ukuran"], ["cakupan", "Cakupan"], ["startup", "Start-up"], ["tipe_kerja", "Tipe kerja"],
].map(([value, label]) => ({ value, label }));

export const ENTITIES: Entity[] = [
  { slug: "ump", title: "UMP Jawa Timur", table: "ump", fields: [year, from, amount, source, sourceUrl], defaultSort: "year", conflict: "year" },
  { slug: "umk", title: "UMK", table: "umk", fields: [region, year, from, amount, source, sourceUrl], filters: ["region_id", "year"], defaultSort: "region_id", conflict: "region_id,year" },
  { slug: "biaya-hidup", title: "Biaya Hidup", table: "living_costs", fields: [region, year, from, amount, { ...source, required: true }, sourceUrl], filters: ["region_id", "year"], defaultSort: "region_id", conflict: "region_id,year" },
  { slug: "perusahaan", title: "Perusahaan", table: "companies", fields: [name, region, sector, size, scope, startup, source, sourceUrl], filters: ["region_id", "sector_id", "size", "scope", "is_startup"], defaultSort: "name", conflict: "name,region_id" },
  { slug: "posisi", title: "Posisi", table: "positions", fields: [name, { name: "sector_ids", label: "Sektor", type: "multi", ref: "sectors", required: true }], defaultSort: "name", conflict: "name" },
  { slug: "sektor", title: "Sektor", table: "sectors", fields: [name], defaultSort: "id", conflict: "name" },
  { slug: "pendidikan", title: "Jenjang Pendidikan", table: "education_levels", fields: [name, ordinal], defaultSort: "ordinal", conflict: "name" },
  { slug: "jurusan", title: "Jurusan", table: "study_programs", fields: [name, { name: "category", label: "Kategori", type: "select", options: [{ value: "SMK", label: "SMK" }, { value: "Perguruan Tinggi", label: "Perguruan Tinggi" }], required: true }], filters: ["category"], defaultSort: "name", conflict: "name" },
  { slug: "skill", title: "Skill", table: "skills", fields: [name, { name: "kind", label: "Jenis", type: "select", options: [{ value: "hard", label: "Hard skill" }, { value: "soft", label: "Soft skill" }], required: true }, { name: "position_ids", label: "Posisi (kosong = semua)", type: "multi", ref: "positions" }, { name: "weight", label: "Bobot (0-1)", type: "number", required: true, min: 0, max: 1 }], filters: ["kind"], defaultSort: "name", conflict: "name,kind" },
  { slug: "koefisien", title: "Koefisien", table: "coefficients", fields: [{ name: "factor", label: "Faktor", type: "select", options: FACTOR_OPTIONS, readOnly: true }, { name: "label", label: "Opsi", type: "text", readOnly: true }, { name: "value", label: "Pengali", type: "number", required: true, min: 0.01, max: 10 }, { name: "is_assumption", label: "Masih asumsi", type: "bool" }], filters: ["factor", "is_assumption"], defaultSort: "factor", noCreate: true, noActive: true },
  { slug: "data-gaji", title: "Data Gaji", table: "salary_data", fields: [
      region, sector,
      { name: "position_id", label: "Posisi", type: "select", ref: "positions", required: true, dependsOn: { field: "sector_id", prop: "sector_ids" } },
      { name: "job_level_id", label: "Level", type: "select", ref: "job_levels", required: true },
      { name: "experience_id", label: "Pengalaman", type: "select", ref: "experience_levels", required: true },
      { name: "education_id", label: "Pendidikan", type: "select", ref: "education_levels", required: true },
      { name: "study_program_id", label: "Jurusan", type: "select", ref: "study_programs" },
      { name: "company_id", label: "Perusahaan", type: "select", ref: "companies" },
      size, scope, startup,
      { name: "work_type", label: "Tipe kerja", type: "select", options: opts(WORK_TYPES), required: true },
      { name: "skill_ids", label: "Skill", type: "multi", ref: "skills", dependsOn: { field: "position_id", prop: "position_ids" } },
      { name: "base_salary", label: "Gaji pokok (Rp)", type: "number", required: true, min: 1, max: 9e9 },
      { name: "fixed_allowance", label: "Tunjangan tetap (Rp)", type: "number", required: true, min: 0, max: 9e9 },
      year, { ...source, required: true },
      { name: "verified", label: "Terverifikasi", type: "bool" },
      { name: "is_sample", label: "Data contoh", type: "bool" },
    ], filters: ["region_id", "sector_id", "position_id", "year", "verified", "is_sample"], defaultSort: "id" },
];

export const TABS: { label: string; href: string; slugs: string[] }[] = [
  { label: "UMP", href: "/admin/ump", slugs: ["ump"] },
  { label: "UMK", href: "/admin/umk", slugs: ["umk"] },
  { label: "Biaya Hidup", href: "/admin/biaya-hidup", slugs: ["biaya-hidup"] },
  { label: "Perusahaan", href: "/admin/perusahaan", slugs: ["perusahaan"] },
  { label: "Posisi & Sektor", href: "/admin/posisi", slugs: ["posisi", "sektor"] },
  { label: "Pendidikan", href: "/admin/pendidikan", slugs: ["pendidikan", "jurusan"] },
  { label: "Skill", href: "/admin/skill", slugs: ["skill"] },
  { label: "Koefisien", href: "/admin/koefisien", slugs: ["koefisien"] },
  { label: "Data Gaji", href: "/admin/data-gaji", slugs: ["data-gaji"] },
  { label: "Model", href: "/admin/model", slugs: ["model"] },
];

export const findEntity = (slug: string) => ENTITIES.find((e) => e.slug === slug);
