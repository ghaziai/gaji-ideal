import { z } from "zod";
import type { Entity, Field } from "./entities";

export type RefRow = { id: number; name: string; sector_ids?: number[]; position_ids?: number[] };
export type Refs = Record<string, RefRow[]>;

const norm = (s: string) => s.trim().toLowerCase();

function choicesFor(field: Field, refs: Refs) {
  if (field.options) return field.options;
  return (refs[field.ref!] ?? []).map((r) => ({ value: String(r.id), label: r.name }));
}

/** Terima nilai (id) maupun label; label ganda dianggap ambigu. */
function resolve(field: Field, raw: string, refs: Refs): string {
  const choices = choicesFor(field, refs);
  const byValue = choices.find((c) => c.value === raw.trim());
  if (byValue) return byValue.value;
  const byLabel = choices.filter((c) => norm(c.label) === norm(raw));
  if (byLabel.length === 1) return byLabel[0].value;
  throw new Error(byLabel.length > 1 ? `"${raw}" cocok dengan beberapa data; pakai id` : `"${raw}" tidak ada di pilihan`);
}

function parseNumber(raw: string) {
  const s = raw.trim();
  if (!/^-?\d+(\.\d+)?$/.test(s)) throw new Error("harus angka tanpa pemisah ribuan (desimal pakai titik)");
  return Number(s);
}

export function parseValue(field: Field, raw: string, refs: Refs): unknown {
  const value = raw.trim().replace(/^'(?=[=+\-@])/, "");
  if (field.type === "bool") {
    if (["", "tidak", "false", "0"].includes(norm(value))) return false;
    if (["ya", "true", "1", "on"].includes(norm(value))) return true;
    throw new Error("isi dengan ya atau tidak");
  }
  if (field.type === "multi") {
    const list = value.split(";").map((v) => v.trim()).filter(Boolean);
    if (field.required && list.length === 0) throw new Error("wajib dipilih");
    return [...new Set(list.map((v) => Number(resolve(field, v, refs))))];
  }
  if (value === "") {
    if (field.required) throw new Error("wajib diisi");
    return null;
  }
  switch (field.type) {
    case "select": {
      const v = resolve(field, value, refs);
      return field.ref ? Number(v) : v;
    }
    case "number":
    case "integer": {
      let schema = z.number().min(field.min ?? -Infinity, `minimal ${field.min}`).max(field.max ?? Infinity, `maksimal ${field.max}`);
      if (field.type === "integer") schema = schema.int("harus bilangan bulat");
      const result = schema.safeParse(parseNumber(value));
      if (!result.success) throw new Error(result.error.issues[0].message);
      return result.data;
    }
    case "date":
      if (!z.iso.date().safeParse(value).success) throw new Error("format tanggal YYYY-MM-DD");
      return value;
    default:
      if (value.length > (field.max ?? 600)) throw new Error(`maksimal ${field.max ?? 600} karakter`);
      if (field.name === "source_url" && !/^https?:\/\//i.test(value)) throw new Error("harus diawali http:// atau https://");
      return value;
  }
}

/**
 * Validasi satu baris. partial=true (ubah lewat CSV) hanya memproses kolom yang ada.
 */
export function parseRow(entity: Entity, raw: Record<string, string>, refs: Refs, partial = false) {
  const data: Record<string, unknown> = {};
  const errors: string[] = [];
  for (const field of entity.fields) {
    if (field.readOnly || (partial && raw[field.name] === undefined)) continue;
    try {
      data[field.name] = parseValue(field, raw[field.name] ?? "", refs);
    } catch (e) {
      errors.push(`${field.label}: ${(e as Error).message}`);
    }
  }
  if (raw.active !== undefined && !entity.noActive) {
    data.active = !["tidak", "false", "0"].includes(norm(raw.active));
  }
  return { data, errors };
}

export function formatValue(field: Field, value: unknown, refs: Refs): string {
  if (field.type === "bool") return value ? "ya" : "tidak";
  if (value === null || value === undefined) return "";
  const label = (v: unknown) => choicesFor(field, refs).find((c) => c.value === String(v))?.label ?? String(v);
  if (field.type === "multi") return (value as number[]).map(label).join("; ");
  if (field.type === "select") return label(value);
  return String(value);
}
