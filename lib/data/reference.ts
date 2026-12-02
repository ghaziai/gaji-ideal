import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ReferenceOptions } from "../validation/hitung";

export function must<T>({ data, error }: { data: T | null; error: { message: string } | null }): T {
  if (error || data === null) throw new Error(error?.message ?? "Data tidak ditemukan");
  return data;
}

export async function loadReference(db: SupabaseClient): Promise<ReferenceOptions> {
  type Row = { id: number; name: string; category: string; kind: "hard" | "soft"; sector_ids: number[]; position_ids: number[] };
  const list = async (table: string, columns: string, order: string) =>
    must(await db.from(table).select(columns).eq("active", true).order(order).limit(1000)) as unknown as Row[];
  const [regions, sectors, positions, jobLevels, experiences, educations, studyPrograms, skills] = await Promise.all([
    list("regions", "id,name", "name"),
    list("sectors", "id,name", "id"),
    list("positions", "id,name,sector_ids", "name"),
    list("job_levels", "id,name", "ordinal"),
    list("experience_levels", "id,name", "ordinal"),
    list("education_levels", "id,name", "ordinal"),
    list("study_programs", "id,name,category", "name"),
    list("skills", "id,name,kind,position_ids", "name"),
  ]);
  return {
    regions,
    sectors,
    positions: positions.map((p) => ({ id: p.id, name: p.name, sectorIds: p.sector_ids })),
    jobLevels,
    experiences,
    educations,
    studyPrograms,
    skills: skills.map((s) => ({ id: s.id, name: s.name, kind: s.kind, positionIds: s.position_ids })),
  };
}
