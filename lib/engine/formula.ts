import type { BreakdownItem, CalcInput, Coefficients, Estimate, Settings, SkillWeights } from "./types";

const FACTORS: [factor: string, label: string, key: (i: CalcInput) => string][] = [
  ["posisi", "Posisi", (i) => String(i.positionId)],
  ["level", "Level jabatan", (i) => String(i.jobLevelId)],
  ["pengalaman", "Pengalaman", (i) => String(i.experienceId)],
  ["pendidikan", "Pendidikan", (i) => String(i.educationId)],
  ["sektor", "Sektor", (i) => String(i.sectorId)],
  ["ukuran", "Ukuran perusahaan", (i) => i.size],
  ["cakupan", "Cakupan perusahaan", (i) => i.scope],
  ["startup", "Start-up", (i) => (i.isStartup ? "ya" : "tidak")],
  ["tipe_kerja", "Tipe kerja", (i) => i.workType],
];

export function skillBonus(skillIds: number[], weights: SkillWeights, max: number) {
  const sum = skillIds.reduce((total, id) => total + (weights[id] ?? 0), 0);
  return Math.min(sum, max);
}

/** Terapkan batas UMK sesuai aturan ukuran perusahaan, lalu bulatkan ke rupiah. */
export function applyFloor(low: number, ideal: number, high: number, umk: number, floorApplies: boolean) {
  const floored = floorApplies && ideal < umk;
  const fix = (n: number) => (floorApplies ? Math.max(Math.round(n), Math.ceil(umk)) : Math.round(n));
  return { low: fix(low), ideal: fix(ideal), high: fix(high), floored };
}

export function formula(
  input: CalcInput,
  umk: number,
  coefficients: Coefficients,
  weights: SkillWeights,
  settings: Settings,
): Estimate {
  let value = umk;
  const breakdown: BreakdownItem[] = [{ label: "UMK daerah (dasar)", multiplier: null, amount: umk }];
  for (const [factor, label, key] of FACTORS) {
    const multiplier = coefficients[`${factor}:${key(input)}`];
    if (multiplier === undefined) throw new Error(`Koefisien ${label} belum diatur`);
    breakdown.push({ label, multiplier, amount: value * multiplier - value });
    value *= multiplier;
  }
  const bonus = skillBonus(input.skillIds, weights, settings.bonusSkillMax);
  breakdown.push({ label: "Bonus skill", multiplier: 1 + bonus, amount: value * bonus });
  value *= 1 + bonus;

  const result = applyFloor(
    value * (1 - settings.rangePct),
    value,
    value * (1 + settings.rangePct),
    umk,
    settings.floorSizes.includes(input.size),
  );
  if (result.floored) breakdown.push({ label: "Penyesuaian ke batas UMK", multiplier: null, amount: umk - value });
  return { ...result, breakdown };
}
