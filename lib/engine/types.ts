import type { Scope, Size, WorkType } from "../constants";

export type CalcInput = {
  regionId: number;
  sectorId: number;
  positionId: number;
  jobLevelId: number;
  experienceId: number;
  educationId: number;
  size: Size;
  scope: Scope;
  isStartup: boolean;
  workType: WorkType;
  skillIds: number[];
};

export type Settings = {
  bonusSkillMax: number;
  rangePct: number;
  floorSizes: string[];
  minTrainingRows: number;
  confidenceMedium: number;
  confidenceHigh: number;
};

/** Kunci: `${faktor}:${kunciOpsi}` */
export type Coefficients = Record<string, number>;
export type SkillWeights = Record<number, number>;

export type BreakdownItem = { label: string; multiplier: number | null; amount: number };

export type Estimate = {
  low: number;
  ideal: number;
  high: number;
  floored: boolean;
  breakdown: BreakdownItem[];
};

export type Layer = { kernel: number[][]; bias: number[] };
export type ModelWeights = { layers: Layer[] };

export type FeatureSchema = {
  region: number[];
  sector: number[];
  position: number[];
  size: string[];
  scope: string[];
  startup: boolean[];
  workType: string[];
  /** id -> nilai ordinal 0..1 */
  level: Record<string, number>;
  experience: Record<string, number>;
  education: Record<string, number>;
  skill: number[];
};

export type Metrics = {
  mae: number;
  mape: number;
  baselineMae: number;
  baselineMape: number;
  /** kuantil 10% dan 90% dari log(aktual / prediksi) pada data uji */
  residualLow: number;
  residualHigh: number;
  trainRows: number;
  valRows: number;
  testRows: number;
  epochs: number;
};

export type ActiveModel = { id: number; weights: ModelWeights; schema: FeatureSchema; metrics: Metrics };
