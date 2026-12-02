import { z } from "zod";
import { MAX_SOFT_SKILLS, SCOPES, SIZES, WORK_TYPES } from "../constants";

const id = z.number().int().positive().max(2_000_000_000);
const ids = z.array(id).max(50).refine((a) => new Set(a).size === a.length, "Pilihan skill ganda");

export const hitungSchema = z.strictObject({
  regionId: id,
  sectorId: id,
  positionId: id,
  jobLevelId: id,
  experienceId: id,
  educationId: id,
  studyProgramId: id.nullable(),
  size: z.enum(SIZES),
  scope: z.enum(SCOPES),
  isStartup: z.boolean(),
  workType: z.enum(WORK_TYPES),
  hardSkillIds: ids,
  softSkillIds: ids.max(MAX_SOFT_SKILLS, `Soft skill maksimal ${MAX_SOFT_SKILLS}`),
});
export type HitungInput = z.infer<typeof hitungSchema>;

export type Option = { id: number; name: string };
export type ReferenceOptions = {
  regions: Option[];
  sectors: Option[];
  positions: (Option & { sectorIds: number[] })[];
  jobLevels: Option[];
  experiences: Option[];
  educations: Option[];
  studyPrograms: (Option & { category: string })[];
  skills: (Option & { kind: "hard" | "soft"; positionIds: number[] })[];
};

export const skillFitsPosition = (skill: { positionIds: number[] }, positionId: number) =>
  skill.positionIds.length === 0 || skill.positionIds.includes(positionId);

export const programCategory = (educationName: string) => (educationName === "SMA/SMK" ? "SMK" : "Perguruan Tinggi");

/** Pastikan setiap nilai input ada di data referensi aktif. */
export function checkReferences(input: HitungInput, ref: ReferenceOptions): string | null {
  const has = (list: Option[], value: number) => list.some((o) => o.id === value);
  if (!has(ref.regions, input.regionId)) return "Kabupaten/kota tidak dikenal";
  if (!has(ref.sectors, input.sectorId)) return "Sektor tidak dikenal";
  const position = ref.positions.find((p) => p.id === input.positionId);
  if (!position || !position.sectorIds.includes(input.sectorId)) return "Posisi tidak tersedia pada sektor ini";
  if (!has(ref.jobLevels, input.jobLevelId)) return "Level jabatan tidak dikenal";
  if (!has(ref.experiences, input.experienceId)) return "Pengalaman tidak dikenal";
  const education = ref.educations.find((e) => e.id === input.educationId);
  if (!education) return "Pendidikan tidak dikenal";
  if (input.studyProgramId !== null) {
    const program = ref.studyPrograms.find((p) => p.id === input.studyProgramId);
    if (!program || program.category !== programCategory(education.name)) return "Jurusan tidak sesuai jenjang pendidikan";
  }
  for (const [list, kind] of [[input.hardSkillIds, "hard"], [input.softSkillIds, "soft"]] as const) {
    for (const skillId of list) {
      const skill = ref.skills.find((s) => s.id === skillId && s.kind === kind);
      if (!skill || !skillFitsPosition(skill, input.positionId)) return "Skill tidak tersedia untuk posisi ini";
    }
  }
  return null;
}
