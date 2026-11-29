import { flights } from './dataset';
import { AIRLINES, AIRPORTS } from './types';
import type { Flight } from './types';

export type DelayClass = 'On Time' | 'Short Delay' | 'Long Delay';

export interface FeatureVector {
  airlineIdx: number;
  sourceIdx: number;
  destIdx: number;
  hour: number;
  month: number; // 0..11
  distance: number;
}

export interface TrainingSample {
  features: FeatureVector;
  label: number; // 0,1,2 index into CLASSES
  raw: Flight;
}

export const CLASSES: DelayClass[] = ['On Time', 'Short Delay', 'Long Delay'];
export const FEATURE_NAMES = ['Airline', 'Source Airport', 'Destination Airport', 'Departure Hour', 'Month', 'Distance'];

export const AIRLINE_LIST = AIRLINES as readonly string[];
export const AIRPORT_CODE_LIST = AIRPORTS.map((a) => a.code) as readonly string[];

const NUM_AIRLINES = AIRLINE_LIST.length;
const NUM_AIRPORTS = AIRPORT_CODE_LIST.length;

function classFor(delay: number, status: string): number {
  if (status === 'Cancelled') return 2; // treat as long delay/severe
  if (delay <= 15) return 0;
  if (delay <= 45) return 1;
  return 2;
}

/**
 * One-hot encode airline, source airport, and destination airport alongside
 * scaled continuous/time features so nominal categories mirror train_model.py.
 */
function encodeFeatures(features: FeatureVector): number[] {
  const vec = new Array<number>(NUM_AIRLINES + NUM_AIRPORTS * 2 + 5).fill(0);
  if (features.airlineIdx >= 0 && features.airlineIdx < NUM_AIRLINES) {
    vec[features.airlineIdx] = 1;
  }
  if (features.sourceIdx >= 0 && features.sourceIdx < NUM_AIRPORTS) {
    vec[NUM_AIRLINES + features.sourceIdx] = 1;
  }
  if (features.destIdx >= 0 && features.destIdx < NUM_AIRPORTS) {
    vec[NUM_AIRLINES + NUM_AIRPORTS + features.destIdx] = 1;
  }
  const offset = NUM_AIRLINES + NUM_AIRPORTS * 2;
  vec[offset] = features.hour / 23;
  vec[offset + 1] = features.hour >= 17 ? 1 : 0; // evening bias
  vec[offset + 2] = features.month / 11;
  vec[offset + 3] = Math.abs(6 - features.month) >= 4 ? 1 : 0; // peak winter/summer season
  vec[offset + 4] = Math.min(1, features.distance / 2600);
  return vec;
}

export function featurize(f: Flight): FeatureVector {
  return {
    airlineIdx: AIRLINE_LIST.indexOf(f.airline),
    sourceIdx: AIRPORT_CODE_LIST.indexOf(f.sourceAirport),
    destIdx: AIRPORT_CODE_LIST.indexOf(f.destinationAirport),
    hour: Number(f.departureTime.slice(0, 2)),
    month: Number(f.departureDate.slice(5, 7)) - 1,
    distance: f.distance,
  };
}

export function buildSamples(): TrainingSample[] {
  return flights.map((f) => {
    const label = classFor(f.departureDelay, f.flightStatus);
    return { features: featurize(f), label, raw: f };
  });
}

// Train/test split
export function splitSamples(samples: TrainingSample[], testRatio = 0.2, seed = 42) {
  const rng = mulberry32(seed);
  const indexed = samples.map((s) => ({ s, r: rng() }));
  indexed.sort((a, b) => a.r - b.r);
  const cut = Math.floor(indexed.length * (1 - testRatio));
  const train = indexed.slice(0, cut).map((x) => x.s);
  const test = indexed.slice(cut).map((x) => x.s);
  return { train, test };
}

// Softmax regression trained via gradient descent.
export interface TrainedModel {
  weights: number[][]; // [classes][features]
  bias: number[];
  featureMean: number[];
  featureStd: number[];
  epochs: number;
  lossHistory: number[];
}

function softmax(logits: number[]): number[] {
  const max = Math.max(...logits);
  const exps = logits.map((l) => Math.exp(l - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / sum);
}

export function trainModel(
  train: TrainingSample[],
  epochs = 120,
  lr = 0.3,
  l2 = 0.001,
  onProgress?: (epoch: number, loss: number) => void,
): TrainedModel {
  const X = train.map((s) => encodeFeatures(s.features));
  const Y = train.map((s) => s.label);
  const numFeatures = X[0].length;
  const numClasses = CLASSES.length;

  // Standardize
  const featureMean = Array<number>(numFeatures).fill(0);
  const featureStd = Array<number>(numFeatures).fill(0);
  for (let j = 0; j < numFeatures; j++) {
    let sum = 0;
    for (const x of X) sum += x[j];
    featureMean[j] = sum / X.length;
  }
  for (let j = 0; j < numFeatures; j++) {
    let sum = 0;
    for (const x of X) sum += (x[j] - featureMean[j]) ** 2;
    featureStd[j] = Math.sqrt(sum / X.length) || 1;
  }
  const Xs = X.map((x) => x.map((v, j) => (v - featureMean[j]) / featureStd[j]));

  const weights = Array.from({ length: numClasses }, () => Array<number>(numFeatures).fill(0));
  const bias = Array<number>(numClasses).fill(0);
  const lossHistory: number[] = [];

  for (let epoch = 0; epoch < epochs; epoch++) {
    const gradW = Array.from({ length: numClasses }, () => Array<number>(numFeatures).fill(0));
    const gradB = Array<number>(numClasses).fill(0);
    let loss = 0;

    for (let i = 0; i < Xs.length; i++) {
      const logits = Array.from({ length: numClasses }, (_, c) =>
        bias[c] + Xs[i].reduce((acc, xj, j) => acc + weights[c][j] * xj, 0),
      );
      const probs = softmax(logits);
      const y = Y[i];
      loss -= Math.log(Math.max(1e-9, probs[y]));
      for (let c = 0; c < numClasses; c++) {
        const err = probs[c] - (c === y ? 1 : 0);
        gradB[c] += err;
        for (let j = 0; j < numFeatures; j++) gradW[c][j] += err * Xs[i][j];
      }
    }

    const n = Xs.length;
    for (let c = 0; c < numClasses; c++) {
      bias[c] -= (lr * gradB[c]) / n;
      for (let j = 0; j < numFeatures; j++) {
        weights[c][j] -= lr * (gradW[c][j] / n + l2 * weights[c][j]);
      }
    }
    lossHistory.push(loss / n);
    if (onProgress && (epoch % 10 === 0 || epoch === epochs - 1)) onProgress(epoch, loss / n);
  }

  return { weights, bias, featureMean, featureStd, epochs, lossHistory };
}

export async function trainModelAsync(
  train: TrainingSample[],
  epochs = 140,
  lr = 0.3,
  l2 = 0.001,
  onProgress?: (epoch: number, loss: number) => void,
): Promise<TrainedModel> {
  const X = train.map((s) => encodeFeatures(s.features));
  const Y = train.map((s) => s.label);
  const numFeatures = X[0].length;
  const numClasses = CLASSES.length;

  const featureMean = Array<number>(numFeatures).fill(0);
  const featureStd = Array<number>(numFeatures).fill(0);
  for (let j = 0; j < numFeatures; j++) {
    let sum = 0;
    for (const x of X) sum += x[j];
    featureMean[j] = sum / X.length;
  }
  for (let j = 0; j < numFeatures; j++) {
    let sum = 0;
    for (const x of X) sum += (x[j] - featureMean[j]) ** 2;
    featureStd[j] = Math.sqrt(sum / X.length) || 1;
  }
  const Xs = X.map((x) => x.map((v, j) => (v - featureMean[j]) / featureStd[j]));

  const weights = Array.from({ length: numClasses }, () => Array<number>(numFeatures).fill(0));
  const bias = Array<number>(numClasses).fill(0);
  const lossHistory: number[] = [];

  for (let epoch = 0; epoch < epochs; epoch++) {
    const gradW = Array.from({ length: numClasses }, () => Array<number>(numFeatures).fill(0));
    const gradB = Array<number>(numClasses).fill(0);
    let loss = 0;

    for (let i = 0; i < Xs.length; i++) {
      const logits = Array.from({ length: numClasses }, (_, c) =>
        bias[c] + Xs[i].reduce((acc, xj, j) => acc + weights[c][j] * xj, 0),
      );
      const probs = softmax(logits);
      const y = Y[i];
      loss -= Math.log(Math.max(1e-9, probs[y]));
      for (let c = 0; c < numClasses; c++) {
        const err = probs[c] - (c === y ? 1 : 0);
        gradB[c] += err;
        for (let j = 0; j < numFeatures; j++) gradW[c][j] += err * Xs[i][j];
      }
    }

    const n = Xs.length;
    for (let c = 0; c < numClasses; c++) {
      bias[c] -= (lr * gradB[c]) / n;
      for (let j = 0; j < numFeatures; j++) {
        weights[c][j] -= lr * (gradW[c][j] / n + l2 * weights[c][j]);
      }
    }
    lossHistory.push(loss / n);
    if (epoch % 10 === 0 || epoch === epochs - 1) {
      onProgress?.(epoch, loss / n);
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  return { weights, bias, featureMean, featureStd, epochs, lossHistory };
}

export function predict(model: TrainedModel, features: FeatureVector): {
  probs: number[];
  predicted: number;
} {
  const x = encodeFeatures(features).map((v, j) => (v - model.featureMean[j]) / model.featureStd[j]);
  const logits = Array.from({ length: CLASSES.length }, (_, c) =>
    model.bias[c] + x.reduce((acc, xj, j) => acc + model.weights[c][j] * xj, 0),
  );
  const probs = softmax(logits);
  let predicted = 0;
  for (let c = 1; c < probs.length; c++) if (probs[c] > probs[predicted]) predicted = c;
  return { probs, predicted };
}

export interface EvaluationMetrics {
  accuracy: number;
  precision: number[];
  recall: number[];
  f1: number[];
  support: number[];
  confusion: number[][]; // [actual][predicted]
  macroF1: number;
}

export function evaluate(model: TrainedModel, test: TrainingSample[]): EvaluationMetrics {
  const numClasses = CLASSES.length;
  const confusion = Array.from({ length: numClasses }, () => Array<number>(numClasses).fill(0));
  for (const s of test) {
    const { predicted } = predict(model, s.features);
    confusion[s.label][predicted]++;
  }

  const precision = Array<number>(numClasses).fill(0);
  const recall = Array<number>(numClasses).fill(0);
  const f1 = Array<number>(numClasses).fill(0);
  const support = Array<number>(numClasses).fill(0);

  let correct = 0;
  for (let a = 0; a < numClasses; a++) {
    for (let p = 0; p < numClasses; p++) support[a] += confusion[a][p];
    correct += confusion[a][a];
  }

  for (let c = 0; c < numClasses; c++) {
    let colSum = 0;
    for (let a = 0; a < numClasses; a++) colSum += confusion[a][c];
    precision[c] = colSum > 0 ? confusion[c][c] / colSum : 0;
    recall[c] = support[c] > 0 ? confusion[c][c] / support[c] : 0;
    f1[c] = precision[c] + recall[c] > 0 ? (2 * precision[c] * recall[c]) / (precision[c] + recall[c]) : 0;
  }

  const macroF1 = f1.reduce((a, b) => a + b, 0) / numClasses;
  const accuracy = test.length ? correct / test.length : 0;

  return { accuracy, precision, recall, f1, support, confusion, macroF1 };
}

// Group feature importance across one-hot & derived features by domain feature.
export function featureImportance(model: TrainedModel): { feature: string; importance: number }[] {
  const colImportance = model.weights[0].map((_, j) => {
    let sum = 0;
    for (let c = 0; c < model.weights.length; c++) sum += Math.abs(model.weights[c][j]);
    return sum / model.weights.length;
  });

  const meanRange = (start: number, end: number) => {
    let s = 0;
    for (let i = start; i < end; i++) s += colImportance[i];
    return s / Math.max(1, end - start);
  };

  const offset = NUM_AIRLINES + NUM_AIRPORTS * 2;
  const raw = [
    meanRange(0, NUM_AIRLINES),
    meanRange(NUM_AIRLINES, NUM_AIRLINES + NUM_AIRPORTS),
    meanRange(NUM_AIRLINES + NUM_AIRPORTS, offset),
    Math.max(colImportance[offset], colImportance[offset + 1]),
    Math.max(colImportance[offset + 2], colImportance[offset + 3]),
    colImportance[offset + 4],
  ];
  const total = raw.reduce((a, b) => a + b, 0) || 1;
  return FEATURE_NAMES.map((f, j) => ({ feature: f, importance: raw[j] / total })).sort(
    (a, b) => b.importance - a.importance,
  );
}

// Deterministic RNG
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
