import type { CalcInput, FeatureSchema, ModelWeights } from "./types";

/** Vektor fitur; null bila ada kategori yang belum dikenal model. */
export function encode(input: CalcInput, schema: FeatureSchema): number[] | null {
  const out: number[] = [];
  const oneHot = <T>(known: T[], value: T) => {
    if (!known.includes(value)) return false;
    for (const k of known) out.push(k === value ? 1 : 0);
    return true;
  };
  const ordinal = (map: Record<string, number>, id: number) => {
    const v = map[String(id)];
    if (v === undefined) return false;
    out.push(v);
    return true;
  };
  const ok =
    oneHot(schema.region, input.regionId) &&
    oneHot(schema.sector, input.sectorId) &&
    oneHot(schema.position, input.positionId) &&
    oneHot(schema.size, input.size) &&
    oneHot(schema.scope, input.scope) &&
    oneHot(schema.startup, input.isStartup) &&
    oneHot(schema.workType, input.workType) &&
    ordinal(schema.level, input.jobLevelId) &&
    ordinal(schema.experience, input.experienceId) &&
    ordinal(schema.education, input.educationId) &&
    input.skillIds.every((id) => schema.skill.includes(id));
  if (!ok) return null;
  for (const id of schema.skill) out.push(input.skillIds.includes(id) ? 1 : 0);
  return out;
}

/** Forward pass: semua lapisan ReLU kecuali lapisan terakhir (linear). */
export function forward(x: number[], model: ModelWeights): number {
  let a = x;
  model.layers.forEach((layer, index) => {
    if (layer.kernel.length !== a.length) throw new Error("Bentuk bobot model tidak cocok");
    const last = index === model.layers.length - 1;
    a = layer.bias.map((bias, j) => {
      let s = bias;
      for (let i = 0; i < a.length; i++) s += a[i] * layer.kernel[i][j];
      return last ? s : Math.max(0, s);
    });
  });
  return a[0];
}

/** Rasio gaji terhadap UMK, atau null bila model tidak bisa dipakai. */
export function predictRatio(input: CalcInput, schema: FeatureSchema, weights: ModelWeights): number | null {
  const x = encode(input, schema);
  if (!x) return null;
  const ratio = Math.exp(forward(x, weights));
  return Number.isFinite(ratio) && ratio > 0 ? ratio : null;
}
