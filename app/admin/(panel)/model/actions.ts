"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fetchAll, requireAdmin } from "@/lib/admin/server";
import { loadBaseline } from "@/lib/data/context";
import { must } from "@/lib/data/reference";
import { encode } from "@/lib/engine/neural";
import type { CalcInput } from "@/lib/engine/types";
import { evaluate, split, type Ordinals, type TrainingRow } from "@/lib/ml/dataset";

type SalaryRow = {
  region_id: number; sector_id: number; position_id: number; job_level_id: number; experience_id: number; education_id: number;
  size: CalcInput["size"]; scope: CalcInput["scope"]; is_startup: boolean; work_type: CalcInput["workType"]; skill_ids: number[];
  base_salary: number; fixed_allowance: number; year: number;
};

async function dataset(db: SupabaseClient) {
  const [salaries, umk, levels, experiences, educations, baseline] = await Promise.all([
    // data contoh (is_sample) tidak pernah ikut training
    fetchAll<SalaryRow>((from, to) => db.from("salary_data").select("*").eq("verified", true).eq("active", true).eq("is_sample", false).order("id").range(from, to)),
    fetchAll<{ region_id: number; year: number; amount: number }>((from, to) => db.from("umk").select("region_id,year,amount").eq("active", true).order("id").range(from, to)),
    db.from("job_levels").select("id,ordinal").then(must),
    db.from("experience_levels").select("id,ordinal").then(must),
    db.from("education_levels").select("id,ordinal").then(must),
    loadBaseline(db),
  ]);
  const umkOf = new Map(umk.map((u) => [`${u.region_id}:${u.year}`, Number(u.amount)]));
  const rows: TrainingRow[] = [];
  let withoutUmk = 0;
  for (const s of salaries) {
    const amount = umkOf.get(`${s.region_id}:${s.year}`);
    if (!amount) {
      withoutUmk++;
      continue;
    }
    rows.push({
      umk: amount,
      salary: Number(s.base_salary) + Number(s.fixed_allowance),
      input: {
        regionId: s.region_id, sectorId: s.sector_id, positionId: s.position_id, jobLevelId: s.job_level_id, experienceId: s.experience_id,
        educationId: s.education_id, size: s.size, scope: s.scope, isStartup: s.is_startup, workType: s.work_type, skillIds: s.skill_ids,
      },
    });
  }
  const ordinal = (list: { id: number; ordinal: number }[]) => Object.fromEntries(list.map((x) => [String(x.id), x.ordinal]));
  const ordinals: Ordinals = { level: ordinal(levels), experience: ordinal(experiences), education: ordinal(educations) };
  return { rows, ordinals, baseline, validRows: salaries.length, withoutUmk };
}

export async function getTrainingData() {
  const { db } = await requireAdmin();
  return dataset(db);
}

const finite = z.number().refine(Number.isFinite);
const ints = z.array(z.number().int()).max(2000);
const scale = z.record(z.string(), finite);
const modelSchema = z.object({
  epochs: z.number().int().min(1).max(10000),
  rowCount: z.number().int(),
  schema: z.object({
    region: ints, sector: ints, position: ints, skill: ints,
    size: z.array(z.string()).max(10), scope: z.array(z.string()).max(10), startup: z.array(z.boolean()).max(2), workType: z.array(z.string()).max(10),
    level: scale, experience: scale, education: scale,
  }),
  weights: z.object({ layers: z.array(z.object({ kernel: z.array(z.array(finite).max(64)).max(3000), bias: z.array(finite).max(64) })).length(3) }),
});

/** Metrik dihitung ulang di server dari bobot yang dikirim browser. */
export async function saveModel(input: z.input<typeof modelSchema>): Promise<{ error?: string }> {
  const { db } = await requireAdmin();
  const parsed = modelSchema.safeParse(input);
  if (!parsed.success) return { error: "Hasil training tidak valid." };
  const { schema, weights, epochs } = parsed.data;
  const { rows, baseline } = await dataset(db);
  if (rows.length !== parsed.data.rowCount) return { error: "Data gaji berubah selama training. Latih ulang." };
  try {
    const { train, val, test } = split(rows);
    const sample = train.find((r) => encode(r.input, schema));
    if (!sample) return { error: "Skema model tidak cocok dengan data." };
    const metrics = { ...evaluate(test, schema, weights, baseline), trainRows: train.length, valRows: val.length, testRows: test.length, epochs };
    const { error } = await db.from("model_versions").insert({ weights, feature_schema: schema, metrics, row_count: rows.length });
    if (error) return { error: error.message };
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath("/admin/model");
  return {};
}

export async function activateModel(id: number | null) {
  const { db } = await requireAdmin();
  const { error } = await db.rpc("activate_model", { p_id: id });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/model");
}
