"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { getTrainingData, saveModel } from "./actions";

export function Trainer() {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    try {
      setStatus("Mengambil data…");
      const data = await getTrainingData();
      const { train } = await import("@/lib/ml/train");
      setStatus(`Melatih model dengan ${data.rows.length} baris…`);
      const result = await train(data.rows, data.ordinals, data.baseline, (epoch, loss) => setStatus(`Epoch ${epoch}, loss validasi ${loss.toFixed(5)}`));
      setStatus("Menyimpan versi model…");
      const saved = await saveModel({ schema: result.schema, weights: result.weights, rowCount: result.rowCount, epochs: result.metrics.epochs });
      setStatus(saved.error ?? "Selesai. Versi baru tersimpan (belum aktif).");
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Training gagal.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid justify-items-start gap-2">
      <Button onClick={run} disabled={busy}>{busy ? "Sedang melatih…" : "Latih Model"}</Button>
      <p role="status" className="text-sm text-muted-foreground">{status}</p>
    </div>
  );
}
