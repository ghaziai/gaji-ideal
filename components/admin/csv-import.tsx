"use client";

import { useState } from "react";
import { importRows, type ImportReport } from "@/app/admin/(panel)/actions";
import { Button } from "@/components/ui/button";
import { parseCsv } from "@/lib/csv";

export function CsvImport({ slug }: { slug: string }) {
  const [header, setHeader] = useState<string[]>([]);
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [done, setDone] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(list: Record<string, string>[], dryRun: boolean) {
    setBusy(true);
    setMessage("");
    try {
      setReport(await importRows(slug, list, dryRun));
      setDone(!dryRun);
    } catch {
      setMessage("Impor gagal. Periksa koneksi lalu coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  async function read(file: File | undefined) {
    setReport(null);
    setRows([]);
    if (!file) return;
    if (file.size > 3_000_000) return setMessage("Berkas terlalu besar (maksimal 3 MB).");
    const [head, ...body] = parseCsv(await file.text());
    if (!head || body.length === 0) return setMessage("Berkas kosong atau tanpa baris data.");
    const names = head.map((h) => h.trim());
    const list = body.map((r) => Object.fromEntries(names.map((n, i) => [n, r[i] ?? ""])));
    setHeader(names);
    setRows(list);
    await run(list, true);
  }

  return (
    <details className="rounded-lg border p-3 text-sm">
      <summary className="cursor-pointer font-medium">Impor CSV</summary>
      <div className="mt-3 grid min-w-0 gap-3">
        <p className="text-muted-foreground">
          Gunakan judul kolom seperti pada template. Relasi boleh ditulis dengan nama; pilihan ganda dipisah titik koma. Baris dengan id akan diubah.
        </p>
        <input type="file" accept=".csv,text/csv" aria-label="Berkas CSV" onChange={(e) => read(e.target.files?.[0])} />
        {message && <p role="alert" className="text-destructive">{message}</p>}
        {rows.length > 0 && (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-xs">
              <thead className="bg-muted"><tr>{header.map((h) => <th key={h} className="p-2 text-left whitespace-nowrap">{h}</th>)}</tr></thead>
              <tbody>{rows.slice(0, 5).map((r, i) => <tr key={i} className="border-t">{header.map((h) => <td key={h} className="max-w-48 truncate p-2">{r[h]}</td>)}</tr>)}</tbody>
            </table>
          </div>
        )}
        {report && (
          <div role="status" className="grid gap-2">
            <p className="font-medium">
              {done ? "Hasil impor" : "Pratinjau"}: {report.ok} baris {done ? "tersimpan" : "valid"}, {report.failed.length} gagal, dari {report.total}.
            </p>
            {report.failed.length > 0 && (
              <ul className="max-h-48 overflow-y-auto rounded-lg border p-2 text-destructive">
                {report.failed.map((f, i) => <li key={i}>Baris {f.line}: {f.message}</li>)}
              </ul>
            )}
            {!done && report.ok > 0 && <Button className="justify-self-start" disabled={busy} onClick={() => run(rows, false)}>Impor {report.ok} baris valid</Button>}
          </div>
        )}
        {busy && <p>Memproses…</p>}
      </div>
    </details>
  );
}
