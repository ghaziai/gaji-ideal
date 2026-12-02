import { describe, expect, it } from "vitest";
import { todayJakarta } from "../lib/constants";
import { parseCsv, toCsv } from "../lib/csv";
import { compute, confidence, pickEffective, type CalcContext } from "../lib/engine/compute";
import { formula } from "../lib/engine/formula";
import { encode, forward } from "../lib/engine/neural";
import type { ActiveModel, CalcInput, Coefficients, Settings } from "../lib/engine/types";
import { activationBlockers, split } from "../lib/ml/dataset";
import { checkReferences, hitungSchema, type ReferenceOptions } from "../lib/validation/hitung";

const input: CalcInput = {
  regionId: 1, sectorId: 1, positionId: 1, jobLevelId: 1, experienceId: 1, educationId: 1,
  size: "menengah", scope: "lokal", isStartup: false, workType: "onsite", skillIds: [],
};
const coefficients: Coefficients = {
  "posisi:1": 1, "level:1": 1, "pengalaman:1": 1, "pendidikan:1": 1, "sektor:1": 1,
  "ukuran:mikro": 0.5, "ukuran:menengah": 1, "ukuran:besar": 1.2, "cakupan:lokal": 1, "startup:tidak": 1, "tipe_kerja:onsite": 1,
};
const settings: Settings = { bonusSkillMax: 0.25, rangePct: 0.15, floorSizes: ["menengah", "besar"], minTrainingRows: 300, confidenceMedium: 10, confidenceHigh: 30 };
const UMK = 5_000_000;

describe("rumus dasar", () => {
  it("mengalikan UMK dengan semua faktor dan bonus skill", () => {
    const r = formula({ ...input, size: "besar", skillIds: [7, 8] }, UMK, { ...coefficients, "level:1": 1.5 }, { 7: 0.04, 8: 0.06 }, settings);
    expect(r.ideal).toBe(Math.round(UMK * 1.5 * 1.2 * 1.1));
    expect(r.low).toBe(Math.round(UMK * 1.5 * 1.2 * 1.1 * 0.85));
    expect(r.high).toBe(Math.round(UMK * 1.5 * 1.2 * 1.1 * 1.15));
  });
  it("rincian kontribusi berjumlah sama dengan nilai ideal", () => {
    const r = formula({ ...input, size: "besar", skillIds: [7] }, UMK, { ...coefficients, "posisi:1": 1.3 }, { 7: 0.05 }, settings);
    expect(r.breakdown.reduce((s, b) => s + b.amount, 0)).toBeCloseTo(r.ideal, 0);
  });
  it("membatasi bonus skill", () => {
    expect(formula({ ...input, skillIds: [1, 2] }, UMK, coefficients, { 1: 0.4, 2: 0.4 }, settings).ideal).toBe(UMK * 1.25);
  });
  it("memakai perubahan koefisien dan UMK secara langsung", () => {
    expect(formula(input, 6_000_000, { ...coefficients, "posisi:1": 1.1 }, {}, settings).ideal).toBe(6_600_000);
  });
  it("menolak koefisien yang belum diatur", () => {
    expect(() => formula({ ...input, positionId: 99 }, UMK, coefficients, {}, settings)).toThrow(/Posisi/);
  });
});

describe("batas UMK", () => {
  const low = { ...coefficients, "level:1": 0.5 };
  it("menengah dan besar tidak boleh di bawah UMK", () => {
    for (const size of ["menengah", "besar"] as const) {
      const r = formula({ ...input, size }, 5_559_079.07, low, {}, settings);
      expect(r.floored).toBe(true);
      expect(r.low).toBeGreaterThanOrEqual(5_559_079.07);
      expect(r.ideal).toBeGreaterThanOrEqual(5_559_079.07);
    }
  });
  it("mikro tidak dipaksa", () => {
    const r = formula({ ...input, size: "mikro" }, UMK, coefficients, {}, settings);
    expect(r.ideal).toBe(2_500_000);
    expect(r.floored).toBe(false);
  });
  it("aturan bisa diubah admin", () => {
    expect(formula({ ...input, size: "mikro" }, UMK, coefficients, {}, { ...settings, floorSizes: ["mikro"] }).ideal).toBe(UMK);
  });
});

// jaringan kecil: keluaran = ln(2) * fitur pertama
const schema = {
  region: [1], sector: [1], position: [1], size: ["menengah"], scope: ["lokal"], startup: [false], workType: ["onsite"],
  level: { "1": 0 }, experience: { "1": 0 }, education: { "1": 0 }, skill: [7],
};
const width = 11;
const model: ActiveModel = {
  id: 1,
  schema,
  weights: { layers: [{ kernel: Array.from({ length: width }, (_, i) => [i === 0 ? Math.log(2) : 0]), bias: [0] }] },
  metrics: { mae: 1, mape: 1, baselineMae: 2, baselineMape: 2, residualLow: -0.1, residualHigh: 0.2, trainRows: 1, valRows: 1, testRows: 1, epochs: 1 },
};
const dated = (amount: number, year = 2026) => ({ amount, year, effectiveFrom: `${year}-01-01` });
const ctx: CalcContext = { umk: dated(UMK), ump: dated(2_446_880.68), livingCost: dated(2_905_004, 2025), coefficients, skillWeights: {}, settings, model, similarCount: 0 };

describe("neural network dan fallback", () => {
  it("memprediksi UMK x exp(output)", () => {
    expect(encode(input, schema)).toHaveLength(width);
    const r = compute(input, ctx);
    expect(r.method).toBe("Neural network");
    expect(r.ideal).toBe(UMK * 2);
    expect(r.breakdown).toHaveLength(0);
  });
  it.each([
    ["daerah", { regionId: 2 }],
    ["posisi", { positionId: 2 }],
    ["ukuran", { size: "besar" as const }],
    ["skill", { skillIds: [99] }],
    ["level", { jobLevelId: 2 }],
  ])("kembali ke rumus bila %s belum dikenal", (_name, patch) => {
    const known = { ...coefficients, "posisi:2": 1, "level:2": 1 };
    const r = compute({ ...input, ...patch }, { ...ctx, coefficients: known });
    expect(r.method).toBe("Rumus dasar");
    expect(r.breakdown.length).toBeGreaterThan(0);
  });
  it("memakai rumus bila tidak ada model aktif", () => {
    expect(compute(input, { ...ctx, model: null }).method).toBe("Rumus dasar");
  });
  it("menolak bobot yang bentuknya salah", () => {
    expect(() => forward([1, 2], model.weights)).toThrow();
  });
  it("syarat aktivasi", () => {
    const m = model.metrics;
    expect(activationBlockers(300, 300, m, 300)).toHaveLength(0);
    expect(activationBlockers(299, 300, m, 299)).toHaveLength(1);
    expect(activationBlockers(300, 300, { ...m, mae: 2 }, 300)).toHaveLength(1);
  });
});

describe("pembanding, peringatan, keyakinan", () => {
  it("memilih data berdasarkan tanggal berlaku", () => {
    const rows = [dated(1, 2026), dated(2, 2027)];
    expect(pickEffective(rows, "2026-12-31")?.year).toBe(2026);
    expect(pickEffective(rows, "2027-01-01")?.year).toBe(2027);
    expect(pickEffective(rows, "2025-12-31")).toBeNull();
    expect(todayJakarta(new Date("2026-12-31T17:30:00Z"))).toBe("2027-01-01");
  });
  it("memperingatkan bila di bawah biaya hidup", () => {
    const r = compute({ ...input, size: "mikro" }, { ...ctx, model: null });
    expect(r.warnings).toHaveLength(1);
    expect(r.notes[0]).toMatch(/mikro/i);
  });
  it("tingkat keyakinan", () => {
    expect([0, 9, 10, 29, 30].map((n) => confidence(n, settings))).toEqual(["rendah", "rendah", "sedang", "sedang", "tinggi"]);
  });
});

describe("validasi input publik", () => {
  const one = [{ id: 1, name: "SMA/SMK" }];
  const ref: ReferenceOptions = {
    regions: one, sectors: one, jobLevels: one, experiences: one, educations: one,
    positions: [{ id: 1, name: "p", sectorIds: [1] }],
    studyPrograms: [{ id: 5, name: "x", category: "Perguruan Tinggi" }],
    skills: [{ id: 7, name: "h", kind: "hard", positionIds: [1] }, { id: 8, name: "h2", kind: "hard", positionIds: [2] }],
  };
  const body = { ...input, skillIds: undefined, studyProgramId: null, hardSkillIds: [7], softSkillIds: [] };
  const { skillIds: _unused, ...valid } = body;
  void _unused;
  it("menerima pilihan yang ada", () => {
    expect(checkReferences(hitungSchema.parse(valid), ref)).toBeNull();
  });
  it("menolak nilai di luar referensi", () => {
    for (const patch of [{ regionId: 9 }, { positionId: 9 }, { hardSkillIds: [8] }, { softSkillIds: [7] }, { studyProgramId: 5 }]) {
      expect(checkReferences(hitungSchema.parse({ ...valid, ...patch }), ref)).not.toBeNull();
    }
  });
  it("menolak teks bebas, field asing, dan soft skill > 5", () => {
    expect(hitungSchema.safeParse({ ...valid, size: "raksasa" }).success).toBe(false);
    expect(hitungSchema.safeParse({ ...valid, catatan: "x" }).success).toBe(false);
    expect(hitungSchema.safeParse({ ...valid, softSkillIds: [1, 2, 3, 4, 5, 6] }).success).toBe(false);
  });
});

describe("CSV dan pembagian data", () => {
  it("membaca kutip, titik koma, dan baris baru", () => {
    expect(parseCsv('a,b\r\n"x, y","z""q\nr"\r\n')).toEqual([["a", "b"], ["x, y", 'z"q\nr']]);
    expect(parseCsv("﻿a;b\n1;2")).toEqual([["a", "b"], ["1", "2"]]);
  });
  it("mencegah injeksi rumus saat ekspor", () => {
    expect(toCsv([["=1+1", -5]])).toBe("'=1+1,-5\r\n");
  });
  it("split 70/15/15 dengan seed tetap", () => {
    const rows = Array.from({ length: 300 }, (_, i) => i);
    const a = split(rows);
    expect([a.train.length, a.val.length, a.test.length]).toEqual([210, 45, 45]);
    expect(split(rows)).toEqual(a);
  });
});
