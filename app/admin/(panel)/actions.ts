"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { findEntity, type Entity } from "@/lib/admin/entities";
import { parseRow, type Refs } from "@/lib/admin/parse";
import { loadRefs, requireAdmin } from "@/lib/admin/server";
import { SIZES } from "@/lib/constants";

const MAX_IMPORT = 1000;

function entityOrThrow(slug: string): Entity {
  const entity = findEntity(slug);
  if (!entity) throw new Error("Tabel tidak dikenal");
  return entity;
}

const friendly = (message: string) =>
  message.includes("duplicate key") ? "Data dengan kunci yang sama sudah ada" : message.includes("violates") ? `Ditolak database: ${message}` : message;

export type FormState = { errors: string[] };

export async function saveRow(slug: string, id: number | null, _state: FormState, form: FormData): Promise<FormState> {
  const { db } = await requireAdmin();
  const entity = entityOrThrow(slug);
  if (id === null && entity.noCreate) return { errors: ["Tabel ini tidak bisa ditambah manual"] };
  const raw: Record<string, string> = {};
  for (const field of entity.fields) {
    raw[field.name] = field.type === "multi" ? form.getAll(field.name).join(";") : String(form.get(field.name) ?? "");
  }
  const { data, errors } = parseRow(entity, raw, await loadRefs(db, entity));
  if (errors.length) return { errors };
  const { data: saved, error } =
    id === null ? await db.from(entity.table).insert(data).select("id") : await db.from(entity.table).update(data).eq("id", id).select("id");
  if (error) return { errors: [friendly(error.message)] };
  if (!saved?.length) return { errors: ["Data tidak ditemukan"] };
  revalidatePath(`/admin/${slug}`);
  redirect(`/admin/${slug}`);
}

export async function setActive(slug: string, id: number, active: boolean) {
  const { db } = await requireAdmin();
  const entity = entityOrThrow(slug);
  if (entity.noActive) return;
  const { error } = await db.from(entity.table).update({ active }).eq("id", z.number().int().parse(id));
  if (error) throw new Error(error.message);
  revalidatePath(`/admin/${slug}`);
}

export type ImportReport = { total: number; ok: number; failed: { line: number; message: string }[] };
const importSchema = z.array(z.record(z.string().max(60), z.string().max(4000))).max(MAX_IMPORT);

/** dryRun=true hanya memvalidasi (pratinjau). */
export async function importRows(slug: string, input: Record<string, string>[], dryRun: boolean): Promise<ImportReport> {
  const { db } = await requireAdmin();
  const entity = entityOrThrow(slug);
  const parsed = importSchema.safeParse(input);
  if (!parsed.success) return { total: input.length, ok: 0, failed: [{ line: 0, message: `Maksimal ${MAX_IMPORT} baris per impor` }] };
  const refs: Refs = await loadRefs(db, entity);
  const report: ImportReport = { total: parsed.data.length, ok: 0, failed: [] };
  for (const [index, raw] of parsed.data.entries()) {
    const line = index + 2; // baris 1 = judul kolom
    const id = raw.id?.trim() ? Number(raw.id) : null;
    if (id !== null && !Number.isInteger(id)) {
      report.failed.push({ line, message: "id harus bilangan bulat" });
      continue;
    }
    if (id === null && entity.noCreate) {
      report.failed.push({ line, message: "Kolom id wajib (ekspor dulu, lalu ubah)" });
      continue;
    }
    const { data, errors } = parseRow(entity, raw, refs, id !== null);
    if (errors.length) {
      report.failed.push({ line, message: errors.join("; ") });
      continue;
    }
    if (!dryRun) {
      const table = db.from(entity.table);
      const result =
        id !== null
          ? await table.update(data).eq("id", id).select("id")
          : entity.conflict
            ? await table.upsert(data, { onConflict: entity.conflict }).select("id")
            : await table.insert(data).select("id");
      if (result.error || !result.data?.length) {
        report.failed.push({ line, message: result.error ? friendly(result.error.message) : `id ${id} tidak ditemukan` });
        continue;
      }
    }
    report.ok++;
  }
  if (!dryRun) revalidatePath(`/admin/${slug}`);
  return report;
}

export async function deleteSamples() {
  const { db } = await requireAdmin();
  const { error } = await db.from("salary_data").delete().eq("is_sample", true);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/data-gaji");
}

const settingsSchema = z
  .object({
    bonus_skill_max: z.coerce.number().min(0).max(2),
    range_pct: z.coerce.number().min(0).max(0.9),
    min_training_rows: z.coerce.number().int().min(30),
    confidence_medium: z.coerce.number().int().min(1),
    confidence_high: z.coerce.number().int().min(2),
    floor_sizes: z.array(z.enum(SIZES)),
  })
  .refine((s) => s.confidence_high > s.confidence_medium, "Ambang tinggi harus lebih besar dari ambang sedang");

export async function saveSettings(_state: FormState & { saved?: boolean }, form: FormData): Promise<FormState & { saved?: boolean }> {
  const { db } = await requireAdmin();
  const parsed = settingsSchema.safeParse({ ...Object.fromEntries(form), floor_sizes: form.getAll("floor_sizes") });
  if (!parsed.success) return { errors: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) };
  const { error } = await db.from("settings").update(parsed.data).eq("id", 1);
  if (error) return { errors: [error.message] };
  revalidatePath("/admin/koefisien");
  return { errors: [], saved: true };
}

export async function logout() {
  const { db } = await requireAdmin();
  await db.auth.signOut();
  redirect("/admin/login");
}
