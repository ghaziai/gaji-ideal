import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { CsvImport } from "@/components/admin/csv-import";
import { SettingsForm } from "@/components/admin/settings-form";
import { Button, buttonVariants } from "@/components/ui/button";
import { findEntity, TABS, type Field } from "@/lib/admin/entities";
import { formatValue, type Refs } from "@/lib/admin/parse";
import { listQuery, loadRefs, requireAdmin, type ListParams } from "@/lib/admin/server";
import { rupiah } from "@/lib/constants";
import { loadBaseline } from "@/lib/data/context";
import { deleteSamples, setActive } from "../actions";

const PER_PAGE = 20;
const selectClass = "h-9 max-w-full rounded-lg border border-input bg-background px-2 text-sm";

export default async function EntityPage({ params, searchParams }: { params: Promise<{ entity: string }>; searchParams: Promise<ListParams> }) {
  const entity = findEntity((await params).entity);
  if (!entity) notFound();
  const { db } = await requireAdmin();
  const sp = await searchParams;
  const refs = await loadRefs(db, entity);
  const page = Math.max(1, Number(sp.page) || 1);
  const { query, sort, ascending } = listQuery(db, entity, refs, sp);
  const { data, count, error } = await query.range((page - 1) * PER_PAGE, page * PER_PAGE - 1);
  const rows = (data ?? []) as unknown as Record<string, unknown>[];
  const pages = Math.max(1, Math.ceil((count ?? 0) / PER_PAGE));
  const settings = entity.slug === "koefisien" ? (await loadBaseline(db)).settings : null;

  const link = (patch: ListParams) => {
    const next = new URLSearchParams(Object.entries({ ...sp, ...patch }).filter((e): e is [string, string] => !!e[1]));
    return `/admin/${entity.slug}?${next}`;
  };
  const exportQuery = new URLSearchParams(Object.entries(sp).filter((e): e is [string, string] => !!e[1] && e[0] !== "page"));
  const display = (field: Field, value: unknown) => {
    if (typeof value !== "object" && ["amount", "base_salary", "fixed_allowance"].includes(field.name)) return rupiah(Number(value));
    return formatValue(field, value, refs) || "—";
  };
  const filterChoices = (field: Field, lookup: Refs) => {
    if (field.type === "bool") return [{ value: "ya", label: "Ya" }, { value: "tidak", label: "Tidak" }];
    if (field.name === "year") return Array.from({ length: 8 }, (_, i) => ({ value: String(2023 + i), label: String(2023 + i) }));
    return field.options ?? (lookup[field.ref!] ?? []).map((r) => ({ value: String(r.id), label: r.name }));
  };
  const siblings = TABS.find((t) => t.slugs.includes(entity.slug))!.slugs;

  return (
    <div className="grid min-w-0 gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {siblings.length > 1 ? (
            siblings.map((s) => (
              <Link key={s} href={`/admin/${s}`} className={buttonVariants({ variant: s === entity.slug ? "secondary" : "ghost" })}>{findEntity(s)!.title}</Link>
            ))
          ) : (
            <h2 className="text-lg font-semibold">{entity.title}</h2>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {!entity.noCreate && <Link href={`/admin/${entity.slug}/baru`} className={buttonVariants()}>Tambah</Link>}
          <a href={`/admin/export/${entity.slug}?${exportQuery}`} className={buttonVariants({ variant: "outline" })}>Ekspor CSV</a>
          <a href={`/admin/export/${entity.slug}?template=1`} className={buttonVariants({ variant: "outline" })}>Template</a>
        </div>
      </div>

      {settings && <SettingsForm settings={settings} />}
      <CsvImport slug={entity.slug} />
      {entity.slug === "data-gaji" && (
        <form action={deleteSamples}>
          <ConfirmButton variant="destructive" size="sm" question="Hapus permanen SEMUA baris berlabel data contoh?">Hapus semua data contoh</ConfirmButton>
        </form>
      )}

      <form method="get" className="flex flex-wrap gap-2">
        <input name="q" defaultValue={sp.q} placeholder="Cari…" aria-label="Cari" className={`${selectClass} w-full sm:w-56`} />
        {(entity.filters ?? []).map((name) => {
          const field = entity.fields.find((f) => f.name === name)!;
          return (
            <select key={name} name={name} defaultValue={sp[name] ?? ""} aria-label={field.label} className={selectClass}>
              <option value="">{field.label}: semua</option>
              {filterChoices(field, refs).map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          );
        })}
        {!entity.noActive && (
          <select name="status" defaultValue={sp.status ?? ""} aria-label="Status" className={selectClass}>
            <option value="">Status: semua</option>
            <option value="aktif">Aktif</option>
            <option value="nonaktif">Nonaktif</option>
          </select>
        )}
        <Button type="submit" variant="secondary">Terapkan</Button>
        <Link href={`/admin/${entity.slug}`} className={buttonVariants({ variant: "ghost" })}>Reset</Link>
      </form>

      {error && <p role="alert" className="text-destructive">Gagal memuat: {error.message}</p>}
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full border-collapse text-sm">
          <thead className="bg-muted">
            <tr>
              {entity.fields.map((f, i) => (
                <th key={f.name} aria-sort={sort === f.name ? (ascending ? "ascending" : "descending") : undefined} className={`p-2 text-left whitespace-nowrap ${i === 0 ? "sticky left-0 z-10 bg-muted" : ""}`}>
                  {f.type === "multi" ? f.label : (
                    <Link href={link({ sort: f.name, dir: sort === f.name && ascending ? "desc" : "asc", page: undefined })}>
                      {f.label}{sort === f.name ? (ascending ? " ↑" : " ↓") : ""}
                    </Link>
                  )}
                </th>
              ))}
              <th className="p-2 text-left">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const id = row.id as number;
              const inactive = !entity.noActive && row.active === false;
              return (
                <tr key={id} className={`border-t ${inactive ? "text-muted-foreground" : ""}`}>
                  {entity.fields.map((f, i) => {
                    const text = display(f, row[f.name]);
                    return (
                      <td key={f.name} title={text} className={`p-2 align-top ${i === 0 ? "sticky left-0 z-10 max-w-40 bg-background font-medium sm:max-w-64" : "max-w-64 truncate whitespace-nowrap"}`}>
                        {f.name === "source_url" && /^https?:\/\//.test(String(row[f.name] ?? "")) ? (
                          <a href={String(row[f.name])} target="_blank" rel="noreferrer noopener" className="underline">Buka</a>
                        ) : text}
                      </td>
                    );
                  })}
                  <td className="p-2 align-top whitespace-nowrap">
                    <div className="flex gap-1">
                      <Link href={`/admin/${entity.slug}/${id}`} className={buttonVariants({ variant: "outline", size: "sm" })}>Ubah</Link>
                      {!entity.noActive && (
                        <form action={setActive.bind(null, entity.slug, id, inactive)}>
                          <Button type="submit" variant="ghost" size="sm">{inactive ? "Aktifkan" : "Nonaktifkan"}</Button>
                        </form>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && <tr><td colSpan={entity.fields.length + 1} className="p-6 text-muted-foreground">Belum ada data.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span>{count ?? 0} baris · halaman {Math.min(page, pages)} dari {pages}</span>
        <div className="flex gap-2">
          {page > 1 && <Link href={link({ page: String(page - 1) })} className={buttonVariants({ variant: "outline", size: "sm" })}>Sebelumnya</Link>}
          {page < pages && <Link href={link({ page: String(page + 1) })} className={buttonVariants({ variant: "outline", size: "sm" })}>Berikutnya</Link>}
        </div>
      </div>
    </div>
  );
}
