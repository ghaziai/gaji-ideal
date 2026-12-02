import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { must } from "../data/reference";
import { sessionClient } from "../supabase/clients";
import type { Entity } from "./entities";
import type { RefRow, Refs } from "./parse";

/** Sesi admin yang sah, atau null. Selalu diverifikasi ke server Auth dan tabel admins. */
export async function getAdmin() {
  const db = await sessionClient();
  const { data } = await db.auth.getUser();
  if (!data.user) return null;
  const { data: row } = await db.from("admins").select("user_id").eq("user_id", data.user.id).maybeSingle();
  return row ? { db, user: data.user } : null;
}

export async function requireAdmin() {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}

/** Ambil semua baris (melewati batas 1000 PostgREST). */
export async function fetchAll<T>(query: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const page = must(await query(from, from + 999));
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
}

const REF_COLUMNS: Record<string, string> = { positions: "id,name,sector_ids", skills: "id,name,position_ids" };

export async function loadRefs(db: SupabaseClient, entity: Entity): Promise<Refs> {
  const tables = [...new Set(entity.fields.flatMap((f) => (f.ref ? [f.ref] : [])))];
  const entries = await Promise.all(
    tables.map(async (table) => {
      const rows = await fetchAll<RefRow>((from, to) =>
        db.from(table).select(REF_COLUMNS[table] ?? "id,name").order("name").order("id").range(from, to) as unknown as PromiseLike<{ data: RefRow[] | null; error: null }>,
      );
      return [table, rows] as const;
    }),
  );
  return Object.fromEntries(entries);
}

export type ListParams = Record<string, string | undefined>;

/** Query daftar dengan pencarian, filter, dan urutan yang sama untuk tabel maupun ekspor. */
export function listQuery(db: SupabaseClient, entity: Entity, refs: Refs, params: ListParams) {
  const embeds = [...new Set(entity.fields.filter((f) => f.ref && f.type === "select").map((f) => `${f.ref}(name)`))];
  let query = db.from(entity.table).select(["*", ...embeds].join(","), { count: "exact" });

  const term = (params.q ?? "").replace(/[,()%*"\\:]/g, " ").trim().slice(0, 80);
  if (term) {
    const parts: string[] = [];
    for (const field of entity.fields) {
      if (field.type === "text") parts.push(`${field.name}.ilike.*${term}*`);
      if (field.type === "select" && field.ref) {
        const ids = (refs[field.ref] ?? []).filter((r) => r.name.toLowerCase().includes(term.toLowerCase())).slice(0, 200).map((r) => r.id);
        if (ids.length) parts.push(`${field.name}.in.(${ids.join(",")})`);
      }
    }
    query = parts.length ? query.or(parts.join(",")) : query.eq("id", -1);
  }
  for (const name of entity.filters ?? []) {
    const value = params[name];
    if (!value) continue;
    const field = entity.fields.find((f) => f.name === name)!;
    if (field.type === "bool") query = query.eq(name, value === "ya");
    else if (field.type === "integer" || field.ref) query = /^\d+$/.test(value) ? query.eq(name, Number(value)) : query;
    else query = query.eq(name, value);
  }
  if (!entity.noActive && params.status) query = query.eq("active", params.status === "aktif");

  const sortable = entity.fields.filter((f) => f.type !== "multi").map((f) => f.name).concat("id");
  const sort = sortable.includes(params.sort ?? "") ? params.sort! : entity.defaultSort;
  const ascending = params.dir !== "desc";
  const field = entity.fields.find((f) => f.name === sort);
  query = field?.ref ? query.order(`${field.ref}(name)`, { ascending }) : query.order(sort, { ascending });
  return { query: query.order("id"), sort, ascending };
}
