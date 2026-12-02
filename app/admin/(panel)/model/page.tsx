import { ConfirmButton } from "@/components/admin/confirm-button";
import { Badge } from "@/components/ui/badge";
import { requireAdmin } from "@/lib/admin/server";
import { rupiah } from "@/lib/constants";
import { loadBaseline } from "@/lib/data/context";
import { must } from "@/lib/data/reference";
import type { Metrics } from "@/lib/engine/types";
import { activationBlockers } from "@/lib/ml/dataset";
import { activateModel } from "./actions";
import { Trainer } from "./trainer";

type Version = { id: number; metrics: Metrics; row_count: number; is_active: boolean; created_at: string };

export default async function ModelPage() {
  const { db } = await requireAdmin();
  const [valid, versions, { settings }] = await Promise.all([
    db.from("salary_data").select("id", { count: "exact", head: true }).match({ verified: true, active: true, is_sample: false }),
    db.from("model_versions").select("id,metrics,row_count,is_active,created_at").order("id", { ascending: false }).limit(50).then(must),
    loadBaseline(db),
  ]);
  const validRows = valid.count ?? 0;
  const list = versions as Version[];
  const active = list.find((v) => v.is_active);
  const when = (s: string) => new Date(s).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" });

  return (
    <div className="grid min-w-0 gap-4">
      <h2 className="text-lg font-semibold">Model neural network</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border p-3"><p className="text-sm text-muted-foreground">Data valid</p><p className="text-2xl font-semibold">{validRows} / {settings.minTrainingRows}</p></div>
        <div className="rounded-lg border p-3 sm:col-span-2"><p className="text-sm text-muted-foreground">Metode yang dipakai publik</p><p className="text-2xl font-semibold">{active ? `Neural network (v${active.id})` : "Rumus dasar"}</p></div>
      </div>
      <p className="text-sm text-muted-foreground">Hanya data terverifikasi, aktif, bukan data contoh, dan punya UMK pada tahunnya yang ikut training. Pembagian 70/15/15 dengan seed tetap.</p>
      <Trainer />
      {active && (
        <form action={activateModel.bind(null, null)}>
          <ConfirmButton variant="outline" question="Kembalikan perhitungan publik ke rumus dasar?">Nonaktifkan model (pakai rumus dasar)</ConfirmButton>
        </form>
      )}
      <div className="grid gap-3">
        {list.map((v) => {
          const blockers = activationBlockers(validRows, settings.minTrainingRows, v.metrics, v.row_count);
          return (
            <article key={v.id} className="grid gap-2 rounded-lg border p-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold">Versi {v.id}</h3>
                {v.is_active && <Badge>Aktif</Badge>}
                <span className="text-muted-foreground">{when(v.created_at)} · {v.row_count} baris · {v.metrics.epochs} epoch</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-72 text-left">
                  <thead><tr><th className="py-1 pr-3">Data uji ({v.metrics.testRows})</th><th className="pr-3">Neural network</th><th>Rumus dasar</th></tr></thead>
                  <tbody>
                    <tr className="border-t"><td className="py-1 pr-3">MAE</td><td className="pr-3">{rupiah(v.metrics.mae)}</td><td>{rupiah(v.metrics.baselineMae)}</td></tr>
                    <tr className="border-t"><td className="py-1 pr-3">MAPE</td><td className="pr-3">{v.metrics.mape.toFixed(1)}%</td><td>{v.metrics.baselineMape.toFixed(1)}%</td></tr>
                  </tbody>
                </table>
              </div>
              {!v.is_active && (blockers.length ? (
                <ul className="list-inside list-disc text-destructive">{blockers.map((b) => <li key={b}>{b}</li>)}</ul>
              ) : (
                <form action={activateModel.bind(null, v.id)}>
                  <ConfirmButton size="sm" question={`Aktifkan model versi ${v.id} untuk publik?`}>Aktifkan / rollback ke versi ini</ConfirmButton>
                </form>
              ))}
            </article>
          );
        })}
        {list.length === 0 && <p className="text-sm text-muted-foreground">Belum ada versi model.</p>}
      </div>
    </div>
  );
}
