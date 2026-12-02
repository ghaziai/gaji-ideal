// Dijalankan di browser admin (dan pada unit test). Jangan diimpor dari kode server.
import * as tf from "@tensorflow/tfjs";
import { encode } from "../engine/neural";
import type { FeatureSchema, Metrics, ModelWeights } from "../engine/types";
import { buildSchema, evaluate, SEED, split, target, type BaselineConfig, type Ordinals, type TrainingRow } from "./dataset";

export type TrainResult = { weights: ModelWeights; schema: FeatureSchema; metrics: Metrics; rowCount: number };

export async function train(
  rows: TrainingRow[],
  ordinals: Ordinals,
  base: BaselineConfig,
  onProgress?: (epoch: number, valLoss: number) => void,
  maxEpochs = 500,
): Promise<TrainResult> {
  if (rows.length < 20) throw new Error("Butuh minimal 20 baris data untuk melatih model.");
  await tf.ready();
  const { train: trainRows, val, test } = split(rows);
  const schema = buildSchema(trainRows, ordinals);
  // baris validasi dengan kategori asing dilewati
  const usable = (list: TrainingRow[]) =>
    list.flatMap((r) => {
      const x = encode(r.input, schema);
      return x ? [{ x, y: target(r) }] : [];
    });
  const trainSet = usable(trainRows);
  const valSet = usable(val).length > 0 ? usable(val) : trainSet;
  const tensor = (set: { x: number[]; y: number }[]) => ({
    x: tf.tensor2d(set.map((s) => s.x)),
    y: tf.tensor2d(set.map((s) => [s.y])),
  });
  const a = tensor(trainSet);
  const b = tensor(valSet);

  const init = (offset: number) => tf.initializers.glorotUniform({ seed: SEED + offset });
  const model = tf.sequential();
  model.add(tf.layers.dense({ units: 32, activation: "relu", inputShape: [trainSet[0].x.length], kernelInitializer: init(1) }));
  model.add(tf.layers.dropout({ rate: 0.2, seed: SEED }));
  model.add(tf.layers.dense({ units: 16, activation: "relu", kernelInitializer: init(2) }));
  model.add(tf.layers.dense({ units: 1, kernelInitializer: init(3) }));
  model.compile({
    optimizer: tf.train.adam(0.01),
    loss: (yTrue: tf.Tensor, yPred: tf.Tensor) => tf.losses.huberLoss(yTrue, yPred, undefined, 0.2),
  });

  // early stopping dengan pemulihan bobot terbaik
  const patience = 30;
  let best = Infinity;
  let bestWeights: tf.Tensor[] = [];
  let wait = 0;
  let epochs = 0;
  for (; epochs < maxEpochs && wait < patience; epochs++) {
    const h = await model.fit(a.x, a.y, { epochs: 1, batchSize: 32, shuffle: false, validationData: [b.x, b.y], verbose: 0 });
    const loss = Number(h.history.val_loss[0]);
    if (loss < best - 1e-6) {
      best = loss;
      wait = 0;
      tf.dispose(bestWeights);
      bestWeights = model.getWeights().map((w) => w.clone());
    } else wait++;
    if (epochs % 10 === 0) {
      onProgress?.(epochs, loss);
      await tf.nextFrame?.();
    }
  }
  if (bestWeights.length === 0) throw new Error("Training gagal (loss tidak valid).");

  const layers: ModelWeights["layers"] = [];
  for (let i = 0; i < bestWeights.length; i += 2) {
    layers.push({ kernel: (await bestWeights[i].array()) as number[][], bias: (await bestWeights[i + 1].array()) as number[] });
  }
  tf.dispose([a.x, a.y, b.x, b.y, ...bestWeights]);
  model.dispose();

  const weights = { layers };
  return {
    weights,
    schema,
    rowCount: rows.length,
    metrics: {
      ...evaluate(test, schema, weights, base),
      trainRows: trainRows.length,
      valRows: val.length,
      testRows: test.length,
      epochs,
    },
  };
}
