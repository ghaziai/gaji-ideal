import { NextResponse } from "next/server";
import { findEntity } from "@/lib/admin/entities";
import { formatValue } from "@/lib/admin/parse";
import { fetchAll, getAdmin, listQuery, loadRefs } from "@/lib/admin/server";
import { toCsv } from "@/lib/csv";

export async function GET(request: Request, context: { params: Promise<{ entity: string }> }) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: "Tidak berwenang" }, { status: 401 });
  const entity = findEntity((await context.params).entity);
  if (!entity) return NextResponse.json({ error: "Tidak ditemukan" }, { status: 404 });

  const params = Object.fromEntries(new URL(request.url).searchParams);
  const template = params.template === "1";
  const columns = [...(template && !entity.noCreate ? [] : ["id"]), ...entity.fields.map((f) => f.name), ...(entity.noActive ? [] : ["active"])];
  const out: unknown[][] = [columns];
  if (!template) {
    const refs = await loadRefs(admin.db, entity);
    const rows = await fetchAll<Record<string, unknown>>(
      (from, to) => listQuery(admin.db, entity, refs, params).query.range(from, to) as unknown as PromiseLike<{ data: Record<string, unknown>[] | null; error: null }>,
    );
    for (const row of rows) {
      out.push(
        columns.map((column) => {
          const field = entity.fields.find((f) => f.name === column);
          if (!field) return column === "active" ? (row.active ? "ya" : "tidak") : row[column];
          if (field.type === "number" || field.type === "integer") return row[column] === null ? "" : Number(row[column]);
          // nama bisa ganda (perusahaan di beberapa daerah): pakai id
          if (column === "company_id") return row[column];
          return formatValue(field, row[column], refs);
        }),
      );
    }
  }
  return new NextResponse("﻿" + toCsv(out), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${template ? "template-" : ""}${entity.slug}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
