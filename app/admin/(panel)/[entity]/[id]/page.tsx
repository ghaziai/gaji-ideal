import { notFound } from "next/navigation";
import { RowForm } from "@/components/admin/row-form";
import { findEntity } from "@/lib/admin/entities";
import { loadRefs, requireAdmin } from "@/lib/admin/server";

export default async function RowPage({ params }: { params: Promise<{ entity: string; id: string }> }) {
  const p = await params;
  const entity = findEntity(p.entity);
  if (!entity) notFound();
  const { db } = await requireAdmin();
  const isNew = p.id === "baru";
  if (isNew ? entity.noCreate : !/^\d+$/.test(p.id)) notFound();

  let row: Record<string, unknown> = {};
  if (!isNew) {
    const { data } = await db.from(entity.table).select("*").eq("id", Number(p.id)).maybeSingle();
    if (!data) notFound();
    row = data;
  }
  const initial = Object.fromEntries(
    entity.fields.map((f) => {
      const value = row[f.name];
      if (f.type === "multi") return [f.name, ((value as number[]) ?? []).map(String)];
      if (f.type === "bool") return [f.name, value ? "ya" : "tidak"];
      return [f.name, value === null || value === undefined ? (isNew && f.name === "fixed_allowance" ? "0" : "") : String(value)];
    }),
  );
  return <RowForm key={p.id} entity={entity} id={isNew ? null : Number(p.id)} refs={await loadRefs(db, entity)} initial={initial} />;
}
