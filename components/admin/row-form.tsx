"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { saveRow } from "@/app/admin/(panel)/actions";
import { Combobox } from "@/components/form/combobox";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Entity, Field } from "@/lib/admin/entities";
import type { Refs } from "@/lib/admin/parse";

type Values = Record<string, string | string[]>;

export function RowForm({ entity, id, refs, initial }: { entity: Entity; id: number | null; refs: Refs; initial: Values }) {
  const [state, action, busy] = useActionState(saveRow.bind(null, entity.slug, id), { errors: [] });
  const [values, setValues] = useState<Values>(initial);
  const [search, setSearch] = useState<Record<string, string>>({});
  const set = (name: string, value: string | string[]) => setValues((v) => ({ ...v, [name]: value }));

  function choices(field: Field) {
    if (field.options) return field.options;
    let rows = refs[field.ref!] ?? [];
    const dep = field.dependsOn;
    if (dep) {
      const parent = Number(values[dep.field]);
      rows = parent ? rows.filter((r) => { const list = r[dep.prop] ?? []; return (dep.prop === "position_ids" && list.length === 0) || list.includes(parent); }) : [];
    }
    return rows.map((r) => ({ value: String(r.id), label: r.name }));
  }

  function control(field: Field) {
    const value = values[field.name];
    if (field.readOnly) {
      const text = field.options?.find((o) => o.value === value)?.label ?? String(value ?? "");
      return (
        <div className="grid gap-1.5 text-sm">
          <span className="font-medium">{field.label}</span>
          <span className="rounded-lg bg-muted px-3 py-2">{text}</span>
        </div>
      );
    }
    if (field.type === "select") {
      const list = choices(field);
      return <Combobox label={field.label + (field.required ? " *" : "")} name={field.name} choices={field.required ? list : [{ value: "", label: "Tidak diisi" }, ...list]} value={String(value ?? "")} onChange={(v) => set(field.name, v)} />;
    }
    if (field.type === "bool") {
      return (
        <label className="flex min-h-10 items-center gap-2 text-sm font-medium">
          <input type="checkbox" name={field.name} value="ya" className="size-4 accent-primary" checked={value === "ya"} onChange={(e) => set(field.name, e.target.checked ? "ya" : "tidak")} />
          {field.label}
        </label>
      );
    }
    if (field.type === "multi") {
      const selected = (value as string[]) ?? [];
      const term = (search[field.name] ?? "").toLowerCase();
      const list = choices(field);
      return (
        <fieldset className="grid gap-2 text-sm sm:col-span-2">
          <legend className="mb-1 font-medium">{field.label} ({selected.length} dipilih)</legend>
          {selected.map((v) => <input key={v} type="hidden" name={field.name} value={v} />)}
          <Input aria-label={`Cari ${field.label}`} placeholder="Cari…" value={search[field.name] ?? ""} onChange={(e) => setSearch((s) => ({ ...s, [field.name]: e.target.value }))} />
          <div className="grid max-h-56 gap-1 overflow-y-auto rounded-lg border p-2 sm:grid-cols-2">
            {list.filter((c) => c.label.toLowerCase().includes(term)).map((c) => (
              <label key={c.value} className="flex items-center gap-2">
                <input type="checkbox" className="size-4 accent-primary" checked={selected.includes(c.value)} onChange={(e) => set(field.name, e.target.checked ? [...selected, c.value] : selected.filter((x) => x !== c.value))} />
                {c.label}
              </label>
            ))}
            {list.length === 0 && <span className="text-muted-foreground">Belum ada pilihan.</span>}
          </div>
        </fieldset>
      );
    }
    const numeric = field.type === "number" || field.type === "integer";
    return (
      <label className="grid gap-1.5 text-sm font-medium">
        {field.label}{field.required ? " *" : ""}
        <Input
          name={field.name}
          type={field.type === "date" ? "date" : numeric ? "number" : "text"}
          step={field.type === "integer" ? 1 : numeric ? "any" : undefined}
          min={numeric ? field.min : undefined}
          max={numeric ? field.max : undefined}
          maxLength={field.type === "text" ? (field.max ?? 600) : undefined}
          required={field.required}
          value={String(value ?? "")}
          onChange={(e) => set(field.name, e.target.value)}
          className="h-10"
        />
      </label>
    );
  }

  return (
    <form action={action} className="grid max-w-3xl gap-4 sm:grid-cols-2">
      <h2 className="text-lg font-semibold sm:col-span-2">{id === null ? "Tambah" : "Ubah"} {entity.title}</h2>
      {entity.fields.map((f) => <div key={f.name} className={`min-w-0 ${f.type === "multi" ? "sm:col-span-2" : ""}`}>{control(f)}</div>)}
      {state.errors.length > 0 && (
        <ul role="alert" className="list-inside list-disc rounded-lg border border-destructive/40 p-3 text-sm text-destructive sm:col-span-2">
          {state.errors.map((e) => <li key={e}>{e}</li>)}
        </ul>
      )}
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" disabled={busy}>{busy ? "Menyimpan…" : "Simpan"}</Button>
        <Link href={`/admin/${entity.slug}`} className={buttonVariants({ variant: "outline" })}>Batal</Link>
      </div>
    </form>
  );
}
