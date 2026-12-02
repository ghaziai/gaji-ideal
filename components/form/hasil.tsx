import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { rupiah } from "@/lib/constants";
import type { CalcResult } from "@/lib/engine/compute";

export function Hasil({ result }: { result: CalcResult }) {
  const references = [
    { label: "UMK daerah", data: result.umk },
    { label: "UMP Jawa Timur", data: result.ump },
    { label: "Biaya hidup per orang", data: result.livingCost },
  ];
  return (
    <div className="grid gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Perkiraan gaji ideal per bulan</CardTitle>
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary">{result.method}</Badge>
            <Badge variant="outline">Keyakinan: {result.confidence}</Badge>
          </div>
        </CardHeader>
        <CardContent className="grid gap-3">
          <div className="rounded-xl bg-primary p-4 text-primary-foreground">
            <p className="text-sm opacity-80">Ideal</p>
            <p className="text-3xl font-semibold break-words tabular-nums">{rupiah(result.ideal)}</p>
          </div>
          <dl className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border p-3">
              <dt className="text-sm text-muted-foreground">Batas bawah</dt>
              <dd className="text-lg font-medium tabular-nums">{rupiah(result.low)}</dd>
            </div>
            <div className="rounded-xl border p-3">
              <dt className="text-sm text-muted-foreground">Batas atas</dt>
              <dd className="text-lg font-medium tabular-nums">{rupiah(result.high)}</dd>
            </div>
          </dl>
          <p className="text-sm text-muted-foreground">
            Tingkat keyakinan dihitung dari {result.similarCount} data gaji terverifikasi dengan posisi, level, dan daerah yang sama.
          </p>
        </CardContent>
      </Card>

      {result.warnings.map((w) => (
        <Alert key={w} variant="destructive">
          <AlertTitle>Peringatan</AlertTitle>
          <AlertDescription>{w}</AlertDescription>
        </Alert>
      ))}
      {result.notes.map((n) => (
        <Alert key={n}>
          <AlertDescription>{n}</AlertDescription>
        </Alert>
      ))}

      <Card>
        <CardHeader>
          <CardTitle>Pembanding</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            {references.map((r) => (
              <li key={r.label} className="flex flex-wrap items-baseline justify-between gap-x-3 py-2">
                <span>
                  {r.label} {r.data && <span className="text-sm text-muted-foreground">(data {r.data.year})</span>}
                </span>
                <span className="font-medium tabular-nums">{r.data ? rupiah(r.data.amount) : "Belum tersedia"}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">
            Biaya hidup = rata-rata pengeluaran per kapita sebulan (BPS, Susenas), untuk satu orang, bukan untuk satu keluarga.
          </p>
        </CardContent>
      </Card>

      {result.breakdown.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Rincian perhitungan</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y text-sm">
              {result.breakdown.map((b) => (
                <li key={b.label} className="grid grid-cols-[1fr_auto] gap-x-3 py-2">
                  <span className="min-w-0">
                    {b.label}
                    {b.multiplier !== null && <span className="text-muted-foreground"> ×{b.multiplier.toLocaleString("id-ID")}</span>}
                  </span>
                  <span className="text-right tabular-nums">
                    {b.multiplier !== null && b.amount >= 0 ? "+" : ""}
                    {rupiah(b.amount)}
                  </span>
                </li>
              ))}
              <li className="grid grid-cols-[1fr_auto] gap-x-3 py-2 font-semibold">
                <span>Nilai ideal</span>
                <span className="tabular-nums">{rupiah(result.ideal)}</span>
              </li>
            </ul>
          </CardContent>
        </Card>
      )}

      <p className="text-xs text-muted-foreground">
        Hasil ini adalah estimasi, bukan ketetapan hukum dan bukan jaminan gaji. Faktor pengali dan bobot skill merupakan asumsi yang
        dikelola admin. Untuk ketentuan upah minimum, rujuk Keputusan Gubernur dan peraturan yang berlaku.
      </p>
    </div>
  );
}
