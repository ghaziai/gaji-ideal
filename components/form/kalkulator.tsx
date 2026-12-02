"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cap, MAX_SOFT_SKILLS, SCOPES, SIZES, WORK_TYPES } from "@/lib/constants";
import type { CalcResult } from "@/lib/engine/compute";
import { hitungSchema, programCategory, skillFitsPosition, type Option, type ReferenceOptions } from "@/lib/validation/hitung";
import { Combobox } from "./combobox";
import { Hasil } from "./hasil";

const EMPTY = {
  regionId: "",
  sectorId: "",
  positionId: "",
  jobLevelId: "",
  experienceId: "",
  educationId: "",
  studyProgramId: "",
  size: "",
  scope: "",
  isStartup: "",
  workType: "",
};
type Fields = typeof EMPTY;

const choices = (list: Option[]) => list.map((o) => ({ value: String(o.id), label: o.name }));

function Radios({ label, options, value, onChange }: { label: string; options: [string, string][]; value: string; onChange: (v: string) => void }) {
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      <RadioGroup value={value} onValueChange={(v) => onChange(String(v))} aria-label={label} className="flex flex-wrap gap-2">
        {options.map(([v, text]) => (
          <label key={v} className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm has-data-checked:border-primary has-data-checked:bg-muted">
            <RadioGroupItem value={v} />
            {text}
          </label>
        ))}
      </RadioGroup>
    </fieldset>
  );
}

function Checks({ label, hint, options, selected, onChange, max }: { label: string; hint?: string; options: Option[]; selected: number[]; onChange: (ids: number[]) => void; max?: number }) {
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      <div className="grid gap-1 min-[480px]:grid-cols-2">
        {options.map((o) => {
          const checked = selected.includes(o.id);
          const locked = !checked && max !== undefined && selected.length >= max;
          return (
            <label key={o.id} className={`flex min-h-9 items-center gap-2 rounded-md px-1 text-sm ${locked ? "opacity-50" : "cursor-pointer hover:bg-muted"}`}>
              <Checkbox checked={checked} disabled={locked} onCheckedChange={(on) => onChange(on ? [...selected, o.id] : selected.filter((i) => i !== o.id))} />
              <span className="min-w-0 break-words">{o.name}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function Kalkulator({ reference }: { reference: ReferenceOptions }) {
  const [f, setF] = useState<Fields>(EMPTY);
  const [hard, setHard] = useState<number[]>([]);
  const [soft, setSoft] = useState<number[]>([]);
  const [result, setResult] = useState<CalcResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const output = useRef<HTMLDivElement>(null);

  const set = (patch: Partial<Fields>) => {
    setF((old) => ({ ...old, ...patch }));
    setResult(null);
    setError("");
  };
  const positionId = Number(f.positionId);
  const positions = reference.positions.filter((p) => p.sectorIds.includes(Number(f.sectorId)));
  const education = reference.educations.find((e) => String(e.id) === f.educationId);
  const programs = education ? reference.studyPrograms.filter((p) => p.category === programCategory(education.name)) : [];
  const hardSkills = positionId ? reference.skills.filter((s) => s.kind === "hard" && skillFitsPosition(s, positionId)) : [];
  const softSkills = reference.skills.filter((s) => s.kind === "soft" && (s.positionIds.length === 0 || s.positionIds.includes(positionId)));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const missing = Object.entries(f).some(([key, value]) => key !== "studyProgramId" && value === "");
    if (missing) return setError("Lengkapi semua pilihan terlebih dahulu.");
    const parsed = hitungSchema.safeParse({
      regionId: Number(f.regionId),
      sectorId: Number(f.sectorId),
      positionId,
      jobLevelId: Number(f.jobLevelId),
      experienceId: Number(f.experienceId),
      educationId: Number(f.educationId),
      studyProgramId: f.studyProgramId ? Number(f.studyProgramId) : null,
      size: f.size,
      scope: f.scope,
      isStartup: f.isStartup === "ya",
      workType: f.workType,
      hardSkillIds: hard,
      softSkillIds: soft,
    });
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/hitung", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(parsed.data) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setResult(body);
      requestAnimationFrame(() => output.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (e) {
      setResult(null);
      setError(e instanceof Error && e.message ? e.message : "Gagal menghubungi server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <form onSubmit={submit} className="grid gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Pekerjaan</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5 sm:col-span-2">
              <Combobox label="Kabupaten/Kota lokasi kerja" choices={choices(reference.regions)} value={f.regionId} onChange={(v) => set({ regionId: v })} />
              <p className="text-xs text-muted-foreground">Untuk kerja remote, pilih kabupaten/kota kantor pemberi kerja.</p>
            </div>
            <Combobox label="Sektor perusahaan" choices={choices(reference.sectors)} value={f.sectorId} onChange={(v) => { set({ sectorId: v, positionId: "" }); setHard([]); setSoft([]); }} />
            <Combobox label="Posisi pekerjaan" choices={choices(positions)} value={f.positionId} disabled={!f.sectorId} placeholder={f.sectorId ? "Pilih…" : "Pilih sektor dulu"} onChange={(v) => { set({ positionId: v }); setHard([]); }} />
            <Combobox label="Level jabatan" choices={choices(reference.jobLevels)} value={f.jobLevelId} onChange={(v) => set({ jobLevelId: v })} />
            <Combobox label="Pengalaman kerja" choices={choices(reference.experiences)} value={f.experienceId} onChange={(v) => set({ experienceId: v })} />
            <Combobox label="Jenjang pendidikan" choices={choices(reference.educations)} value={f.educationId} onChange={(v) => set({ educationId: v, studyProgramId: "" })} />
            <Combobox label="Jurusan (opsional)" choices={[{ value: "", label: "Tidak diisi" }, ...choices(programs)]} value={f.studyProgramId} disabled={!education} placeholder={education ? "Tidak diisi" : "Pilih jenjang dulu"} onChange={(v) => set({ studyProgramId: v })} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Perusahaan</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            <Radios label="Ukuran perusahaan" options={SIZES.map((s) => [s, cap(s)])} value={f.size} onChange={(v) => set({ size: v })} />
            <Radios label="Cakupan perusahaan" options={SCOPES.map((s) => [s, cap(s)])} value={f.scope} onChange={(v) => set({ scope: v })} />
            <Radios label="Perusahaan rintisan (start-up)" options={[["ya", "Ya"], ["tidak", "Tidak"]]} value={f.isStartup} onChange={(v) => set({ isStartup: v })} />
            <Radios label="Tipe kerja" options={WORK_TYPES.map((s) => [s, cap(s)])} value={f.workType} onChange={(v) => set({ workType: v })} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Skill</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-5">
            {positionId ? (
              <Checks label="Hard skill" options={hardSkills} selected={hard} onChange={(v) => { setHard(v); setResult(null); }} />
            ) : (
              <p className="text-sm text-muted-foreground">Pilih posisi untuk melihat hard skill.</p>
            )}
            <Checks label="Soft skill" hint={`Maksimal ${MAX_SOFT_SKILLS} (terpilih ${soft.length}).`} options={softSkills} selected={soft} max={MAX_SOFT_SKILLS} onChange={(v) => { setSoft(v); setResult(null); }} />
          </CardContent>
        </Card>

        {error && (
          <p role="alert" className="rounded-lg border border-destructive/40 p-3 text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" disabled={busy} className="h-11">
          {busy ? "Menghitung…" : "Hitung gaji ideal"}
        </Button>
      </form>

      <div ref={output} aria-live="polite" className="min-w-0 scroll-mt-4 lg:sticky lg:top-4">
        {result ? (
          <Hasil result={result} />
        ) : (
          <div className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
            Isi pilihan lalu tekan <b>Hitung gaji ideal</b>. Pilihan Anda tidak disimpan.
          </div>
        )}
      </div>
    </div>
  );
}
