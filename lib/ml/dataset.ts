import { formula } from "../engine/formula";
import { predictRatio } from "../engine/neural";
import type { CalcInput, Coefficients, FeatureSchema, Metrics, ModelWeights, Settings, SkillWeights } from "../engine/types";

export type TrainingRow = { input: CalcInput; salary: number; umk: number };
export type Ordinals = Record<"level" | "experience" | "education", Record<string, number>>;
export type BaselineConfig = { coefficients: Coefficients; skillWeights: SkillWeights; settings: Settings };

export const SEED = 42;

export function seededShuffle<T>(rows: T[], seed = SEED): T[] {
  let s = seed >>> 0;
  const random = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const a = [...rows];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function split<T>(rows: T[], seed = SEED) {
  const a = seededShuffle(rows, seed);
  const train = Math.floor(a.length * 0.7);
  const val = Math.floor(a.length * 0.15);
  return { train: a.slice(0, train), val: a.slice(train, train + val), test: a.slice(train + val) };
}

/** Skema hanya memuat kategori yang muncul pada data latih. */
export function buildSchema(rows: TrainingRow[], ordinals: Ordinals): FeatureSchema {
  const unique = <T>(pick: (i: CalcInput) => T) =>
    [...new Set(rows.map((r) => pick(r.input)))].sort((a, b) => String(a).localeCompare(String(b), "en", { numeric: true }));
  const scaled = (map: Record<string, number>, ids: number[]) => {
    const max = Math.max(1, ...Object.values(map));
    return Object.fromEntries(ids.map((id) => [String(id), (map[String(id)] ?? 0) / max]));
  };
  return {
    region: unique((i) => i.regionId),
    sector: unique((i) => i.sectorId),
    position: unique((i) => i.positionId),
    size: unique<string>((i) => i.size),
    scope: unique<string>((i) => i.scope),
    startup: unique((i) => i.isStartup),
    workType: unique<string>((i) => i.workType),
    level: scaled(ordinals.level, unique((i) => i.jobLevelId)),
    experience: scaled(ordinals.experience, unique((i) => i.experienceId)),
    education: scaled(ordinals.education, unique((i) => i.educationId)),
    skill: [...new Set(rows.flatMap((r) => r.input.skillIds))].sort((a, b) => a - b),
  };
}

export const target = (r: TrainingRow) => Math.log(r.salary / r.umk);

function quantile(values: number[], q: number) {
  const a = [...values].sort((x, y) => x - y);
  const pos = (a.length - 1) * q;
  const lo = Math.floor(pos);
  return a[lo] + (a[Math.ceil(pos)] - a[lo]) * (pos - lo);
}

/** MAE/MAPE model (dengan fallback rumus untuk kategori asing) dibanding rumus dasar. */
export function evaluate(
  test: TrainingRow[],
  schema: FeatureSchema,
  weights: ModelWeights,
  base: BaselineConfig,
): Pick<Metrics, "mae" | "mape" | "baselineMae" | "baselineMape" | "residualLow" | "residualHigh"> {
  if (test.length === 0) throw new Error("Data uji kosong");
  let mae = 0;
  let mape = 0;
  let baselineMae = 0;
  let baselineMape = 0;
  const residuals: number[] = [];
  for (const row of test) {
    const rule = formula(row.input, row.umk, base.coefficients, base.skillWeights, base.settings).ideal;
    const ratio = predictRatio(row.input, schema, weights);
    let prediction = ratio === null ? rule : ratio * row.umk;
    if (base.settings.floorSizes.includes(row.input.size)) prediction = Math.max(prediction, row.umk);
    mae += Math.abs(prediction - row.salary);
    mape += Math.abs(prediction - row.salary) / row.salary;
    baselineMae += Math.abs(rule - row.salary);
    baselineMape += Math.abs(rule - row.salary) / row.salary;
    residuals.push(Math.log(row.salary / prediction));
  }
  const n = test.length;
  return {
    mae: mae / n,
    mape: (mape / n) * 100,
    baselineMae: baselineMae / n,
    baselineMape: (baselineMape / n) * 100,
    residualLow: quantile(residuals, 0.1),
    residualHigh: quantile(residuals, 0.9),
  };
}

export function activationBlockers(validRows: number, minRows: number, metrics: Metrics, rowCount: number) {
  const reasons: string[] = [];
  if (validRows < minRows || rowCount < minRows)
    reasons.push(`Butuh minimal ${minRows} data terverifikasi (saat ini ${validRows}, saat dilatih ${rowCount}).`);
  if (!(metrics.mae < metrics.baselineMae)) reasons.push("MAE model tidak lebih kecil daripada MAE rumus dasar.");
  return reasons;
}
