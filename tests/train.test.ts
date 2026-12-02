import { describe, expect, it } from "vitest";
import { predictRatio } from "../lib/engine/neural";
import type { CalcInput, Coefficients } from "../lib/engine/types";
import { split, target } from "../lib/ml/dataset";
import { train } from "../lib/ml/train";

// Data SINTETIS hanya untuk menguji alur training; tidak pernah masuk database.
const rows = Array.from({ length: 320 }, (_, i) => {
  const input: CalcInput = {
    regionId: 1 + (i % 3), sectorId: 1, positionId: 1 + (i % 4), jobLevelId: 1 + (i % 5), experienceId: 1, educationId: 1,
    size: "besar", scope: "lokal", isStartup: false, workType: "onsite", skillIds: i % 2 ? [7] : [],
  };
  const umk = 3_000_000 + (i % 3) * 500_000;
  return { input, umk, salary: umk * (1.1 + 0.35 * (i % 5) + 0.1 * (i % 4) + (i % 2) * 0.1) };
});
const coefficients: Coefficients = Object.fromEntries(
  ["posisi:1", "posisi:2", "posisi:3", "posisi:4", "level:1", "level:2", "level:3", "level:4", "level:5", "pengalaman:1", "pendidikan:1", "sektor:1", "ukuran:besar", "cakupan:lokal", "startup:tidak", "tipe_kerja:onsite"].map((k) => [k, 1]),
);
const settings = { bonusSkillMax: 0.25, rangePct: 0.15, floorSizes: ["besar"], minTrainingRows: 300, confidenceMedium: 10, confidenceHigh: 30 };
const ordinals = { level: { "1": 0, "2": 1, "3": 2, "4": 3, "5": 4 }, experience: { "1": 0 }, education: { "1": 0 } };

describe("training TensorFlow.js", () => {
  it(
    "bobot yang disimpan bisa dipakai inferensi server dan mengalahkan rumus yang buruk",
    async () => {
      const result = await train(rows, ordinals, { coefficients, skillWeights: {}, settings }, undefined, 150);
      expect(result.weights.layers.map((l) => l.bias.length)).toEqual([32, 16, 1]);
      expect(result.metrics.mae).toBeLessThan(result.metrics.baselineMae);
      const test = split(rows).test;
      const error = test.reduce((s, r) => s + Math.abs(Math.log(predictRatio(r.input, result.schema, result.weights)!) - target(r)), 0) / test.length;
      expect(error).toBeLessThan(0.15);
    },
    120_000,
  );
});
