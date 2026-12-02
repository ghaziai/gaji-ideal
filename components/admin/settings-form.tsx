"use client";

import { useActionState } from "react";
import { saveSettings } from "@/app/admin/(panel)/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cap, SIZES } from "@/lib/constants";
import type { Settings } from "@/lib/engine/types";

export function SettingsForm({ settings }: { settings: Settings }) {
  const [state, action, busy] = useActionState(saveSettings, { errors: [] });
  const fields: [string, string, number, string][] = [
    ["bonus_skill_max", "Maksimum bonus skill (0,25 = 25%)", settings.bonusSkillMax, "0.01"],
    ["range_pct", "Lebar rentang ± (0,15 = 15%)", settings.rangePct, "0.01"],
    ["min_training_rows", "Minimal data untuk aktivasi model", settings.minTrainingRows, "1"],
    ["confidence_medium", "Data mirip untuk keyakinan sedang", settings.confidenceMedium, "1"],
    ["confidence_high", "Data mirip untuk keyakinan tinggi", settings.confidenceHigh, "1"],
  ];
  return (
    <details className="rounded-lg border p-3 text-sm">
      <summary className="cursor-pointer font-medium">Pengaturan rumus</summary>
      <form action={action} className="mt-3 grid gap-3 sm:grid-cols-2">
        {fields.map(([name, label, value, step]) => (
          <label key={name} className="grid gap-1">
            {label}
            <Input name={name} type="number" step={step} min={0} defaultValue={value} required />
          </label>
        ))}
        <fieldset className="grid gap-1">
          <legend className="mb-1">Ukuran perusahaan yang wajib ≥ UMK</legend>
          <div className="flex flex-wrap gap-3">
            {SIZES.map((s) => (
              <label key={s} className="flex items-center gap-1.5">
                <input type="checkbox" name="floor_sizes" value={s} defaultChecked={settings.floorSizes.includes(s)} className="size-4 accent-primary" />
                {cap(s)}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex items-center gap-3 sm:col-span-2">
          <Button type="submit" disabled={busy}>Simpan pengaturan</Button>
          {state.saved && <span role="status">Tersimpan.</span>}
          {state.errors.length > 0 && <span role="alert" className="text-destructive">{state.errors.join("; ")}</span>}
        </div>
      </form>
    </details>
  );
}
