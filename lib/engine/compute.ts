import { applyFloor, formula } from "./formula";
import { predictRatio } from "./neural";
import type { ActiveModel, CalcInput, Coefficients, Estimate, Settings, SkillWeights } from "./types";

export type Dated = { year: number; effectiveFrom: string; amount: number };

/** Data aktif terbaru yang sudah berlaku pada tanggal tertentu. */
export function pickEffective<T extends Dated>(rows: T[], today: string): T | null {
  return (
    rows.filter((r) => r.effectiveFrom <= today).sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0] ?? null
  );
}

export type Confidence = "rendah" | "sedang" | "tinggi";
export function confidence(similar: number, settings: Settings): Confidence {
  if (similar >= settings.confidenceHigh) return "tinggi";
  return similar >= settings.confidenceMedium ? "sedang" : "rendah";
}

export type CalcContext = {
  umk: Dated;
  ump: Dated;
  livingCost: Dated | null;
  coefficients: Coefficients;
  skillWeights: SkillWeights;
  settings: Settings;
  model: ActiveModel | null;
  similarCount: number;
};

export type CalcResult = Estimate & {
  method: "Rumus dasar" | "Neural network";
  confidence: Confidence;
  similarCount: number;
  umk: Dated;
  ump: Dated;
  livingCost: Dated | null;
  notes: string[];
  warnings: string[];
};

export function compute(input: CalcInput, ctx: CalcContext): CalcResult {
  const { umk, settings, model } = ctx;
  const floorApplies = settings.floorSizes.includes(input.size);
  const ratio = model ? predictRatio(input, model.schema, model.weights) : null;

  let estimate: Estimate;
  if (ratio !== null && model) {
    const ideal = umk.amount * ratio;
    const low = ideal * Math.exp(Math.min(model.metrics.residualLow, 0));
    const high = ideal * Math.exp(Math.max(model.metrics.residualHigh, 0));
    estimate = { ...applyFloor(low, ideal, high, umk.amount, floorApplies), breakdown: [] };
  } else {
    estimate = formula(input, umk.amount, ctx.coefficients, ctx.skillWeights, settings);
  }

  const notes: string[] = [];
  const warnings: string[] = [];
  if (estimate.floored) {
    notes.push("Hasil perhitungan berada di bawah UMK, sehingga dinaikkan ke UMK sesuai aturan ukuran perusahaan ini.");
  } else if (!floorApplies) {
    notes.push(
      estimate.ideal < umk.amount
        ? "Nilai ideal di bawah UMK. Usaha mikro dan kecil dapat dikecualikan dari upah minimum menurut regulasi (PP 36/2021 beserta perubahannya) bila syaratnya terpenuhi; periksa ketentuan yang berlaku."
        : "Untuk usaha mikro dan kecil batas UMK tidak dipaksakan; nilai ideal ini tidak di bawah UMK.",
    );
  }
  if (ctx.livingCost && estimate.ideal < ctx.livingCost.amount) {
    warnings.push("Nilai ideal berada di bawah estimasi biaya hidup satu orang di daerah ini.");
  } else if (ctx.livingCost && estimate.low < ctx.livingCost.amount) {
    warnings.push("Batas bawah rentang berada di bawah estimasi biaya hidup satu orang di daerah ini.");
  }

  return {
    ...estimate,
    method: ratio !== null ? "Neural network" : "Rumus dasar",
    confidence: confidence(ctx.similarCount, settings),
    similarCount: ctx.similarCount,
    umk,
    ump: ctx.ump,
    livingCost: ctx.livingCost,
    notes,
    warnings,
  };
}
