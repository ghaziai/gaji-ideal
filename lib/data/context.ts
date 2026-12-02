import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { pickEffective, type CalcContext, type Dated } from "../engine/compute";
import type { ActiveModel, CalcInput, Coefficients, Settings, SkillWeights } from "../engine/types";
import { must } from "./reference";

type DatedRow = { year: number; effective_from: string; amount: number | string };
export const toDated = (r: DatedRow): Dated => ({ year: r.year, effectiveFrom: r.effective_from, amount: Number(r.amount) });

export async function loadBaseline(db: SupabaseClient) {
  const [coefficientRows, skillRows, s] = await Promise.all([
    db.from("coefficients").select("factor,option_key,value").limit(1000).then(must),
    db.from("skills").select("id,weight").limit(1000).then(must),
    db.from("settings").select("*").eq("id", 1).single().then(must),
  ]);
  const coefficients: Coefficients = Object.fromEntries(coefficientRows.map((c) => [`${c.factor}:${c.option_key}`, Number(c.value)]));
  const skillWeights: SkillWeights = Object.fromEntries(skillRows.map((r) => [r.id, Number(r.weight)]));
  const settings: Settings = {
    bonusSkillMax: Number(s.bonus_skill_max),
    rangePct: Number(s.range_pct),
    floorSizes: s.floor_sizes,
    minTrainingRows: s.min_training_rows,
    confidenceMedium: s.confidence_medium,
    confidenceHigh: s.confidence_high,
  };
  return { coefficients, skillWeights, settings };
}

export async function loadContext(db: SupabaseClient, input: CalcInput, today: string): Promise<CalcContext> {
  const dated = (table: string) => db.from(table).select("year,effective_from,amount").eq("active", true);
  const [baseline, umkRows, umpRows, livingRows, modelRows, similar] = await Promise.all([
    loadBaseline(db),
    dated("umk").eq("region_id", input.regionId).then(must),
    dated("ump").then(must),
    dated("living_costs").eq("region_id", input.regionId).then(must),
    db.from("model_versions").select("id,weights,feature_schema,metrics").eq("is_active", true).limit(1).then(must),
    db
      .from("salary_data")
      .select("id", { count: "exact", head: true })
      .match({ position_id: input.positionId, job_level_id: input.jobLevelId, region_id: input.regionId })
      .match({ verified: true, active: true, is_sample: false }),
  ]);
  if (similar.error) throw new Error(similar.error.message);
  const umk = pickEffective((umkRows as DatedRow[]).map(toDated), today);
  const ump = pickEffective((umpRows as DatedRow[]).map(toDated), today);
  if (!umk || !ump) throw new Error("Data UMK/UMP yang berlaku belum tersedia");
  const m = modelRows[0];
  const model: ActiveModel | null = m ? { id: m.id, weights: m.weights, schema: m.feature_schema, metrics: m.metrics } : null;
  return {
    ...baseline,
    umk,
    ump,
    livingCost: pickEffective((livingRows as DatedRow[]).map(toDated), today),
    model,
    similarCount: similar.count ?? 0,
  };
}
