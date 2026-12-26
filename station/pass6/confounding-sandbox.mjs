/**
 * confounding-sandbox.mjs — honest stiffness-estimation sandbox (no inverse crime).
 *
 * Purpose (Dr Kenneth Afebu's capsule-vibration ML context): show, with a
 * transparent linear estimator, how an apparently good stiffness estimate from
 * capsule vibration degrades when
 *   (a) mucosal friction differs from the training surface but is not observed,
 *   (b) the accelerometer noise floor rises,
 *   (c) the test stiffness lies outside the training range (OOD split).
 *
 * Why this is not an inverse crime:
 *   - Training data come from the COMPLIANT one-sided bumper capsule
 *     (kb = 1500 N/m, cb = 0.55 N s/m), the model used by the live Capsule tool.
 *   - Test data come from a structurally different plant: a RIGID one-sided
 *     impact bumper with restitution e = 0.6, plus Coulomb-Stribeck friction with
 *     a static/kinetic ratio of 1.15. The estimator never sees the training
 *     plant's equations at test time.
 *   - Features are computed from a noisy shell-acceleration signal only, as a
 *     bench accelerometer would see it.
 *
 * Estimator: ridge regression on standardised features, closed form, lambda 1e-3.
 */

import { createCapsuleSim } from "./capsule-nonsmooth.mjs";

export function splitmix32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x9e3779b9) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 16), 0x21f0aaad);
    t = Math.imul(t ^ (t >>> 15), 0x735a2d97);
    return (t ^ (t >>> 15)) >>> 0;
  };
}

/** xoshiro128** seeded by splitmix32. Returns uint32. */
export function xoshiro128ss(seed) {
  const sm = splitmix32(seed);
  let s0 = sm(), s1 = sm(), s2 = sm(), s3 = sm();
  const rotl = (x, k) => ((x << k) | (x >>> (32 - k))) >>> 0;
  return function () {
    const result = Math.imul(rotl(Math.imul(s1, 5) >>> 0, 7), 9) >>> 0;
    const t = (s1 << 9) >>> 0;
    s2 ^= s0; s3 ^= s1; s1 ^= s2; s0 ^= s3; s2 ^= t;
    s3 = rotl(s3, 11);
    return result >>> 0;
  };
}

export function gaussianSource(seed) {
  const u = xoshiro128ss(seed);
  let spare = null;
  return function () {
    if (spare !== null) { const v = spare; spare = null; return v; }
    let a = u() / 4294967296, b = u() / 4294967296;
    if (a < 1e-300) a = 1e-300;
    const r = Math.sqrt(-2 * Math.log(a));
    spare = r * Math.sin(2 * Math.PI * b);
    return r * Math.cos(2 * Math.PI * b);
  };
}

export const FEATURE_NAMES = ["dominantHarmonicRatio", "impactImpulseRms", "stickPhaseDuty", "accelRms", "crestFactor"];

/**
 * Simulate one capsule run and extract accelerometer features.
 * plant: "compliant" (training) or "rigid" (test).
 */
export function capsuleFeatures({ k, mu, f = 20, F0 = 0.065, plant = "compliant", noise = 0, seed = 8388, duration = 3, transient = 1, fs = 2000 }) {
  const friction = plant === "rigid"
    ? { muF: mu, muB: mu, muFs: 1.15 * mu, muBs: 1.15 * mu }
    : { muF: mu, muB: mu };
  const bumper = plant === "rigid" ? { mode: "impact", e: 0.6 } : { mode: "compliant" };
  const sim = createCapsuleSim({ params: { k, f, F0, friction, bumper }, recordImpacts: false });
  const dt = 1 / fs;
  const nAll = Math.round(duration * fs);
  const acc = new Float64Array(nAll + 1);
  const vs = new Float64Array(nAll + 1);
  let prevV = sim.state.vs;
  for (let i = 1; i <= nAll; i++) {
    sim.advanceTo(i * dt);
    const v = sim.state.vs;
    acc[i] = (v - prevV) / dt;
    vs[i] = v;
    prevV = v;
  }
  const g = gaussianSource(seed);
  const i0 = Math.round(transient * fs);
  const n = nAll - i0;
  const a = new Float64Array(n);
  let stick = 0;
  for (let i = 0; i < n; i++) {
    a[i] = acc[i0 + i] + noise * g();
    if (Math.abs(vs[i0 + i]) < 2e-4) stick++;
  }
  // harmonic amplitudes at drive frequency and 2nd/3rd harmonics (Goertzel-like direct sums)
  const amp = (fh) => {
    let re = 0, im = 0;
    for (let i = 0; i < n; i++) { const ph = 2 * Math.PI * fh * (i / fs); re += a[i] * Math.cos(ph); im += a[i] * Math.sin(ph); }
    return 2 * Math.hypot(re, im) / n;
  };
  const a1 = amp(f), a2 = amp(2 * f), a3 = amp(3 * f);
  let se = 0, peak = 0, jerk = 0;
  for (let i = 0; i < n; i++) { se += a[i] * a[i]; if (Math.abs(a[i]) > peak) peak = Math.abs(a[i]); }
  for (let i = 1; i < n; i++) { const d = a[i] - a[i - 1]; jerk += d * d; }
  const rms = Math.sqrt(se / n);
  return {
    dominantHarmonicRatio: a1 > 0 ? Math.hypot(a2, a3) / a1 : 0,
    impactImpulseRms: Math.sqrt(jerk / Math.max(1, n - 1)) / (rms + 1e-12),
    stickPhaseDuty: stick / n,
    accelRms: rms,
    crestFactor: rms > 0 ? peak / rms : 0,
  };
}

function featuresToRow(ft) { return FEATURE_NAMES.map((n) => ft[n]); }

export function ridgeFit(X, y, lambda = 1e-3) {
  const n = X.length, d = X[0].length;
  const mean = new Array(d).fill(0), sd = new Array(d).fill(0);
  for (const row of X) for (let j = 0; j < d; j++) mean[j] += row[j] / n;
  for (const row of X) for (let j = 0; j < d; j++) sd[j] += (row[j] - mean[j]) ** 2 / n;
  for (let j = 0; j < d; j++) sd[j] = Math.sqrt(sd[j]) || 1;
  let yMean = 0;
  for (const v of y) yMean += v / n;
  const Z = X.map((row) => row.map((v, j) => (v - mean[j]) / sd[j]));
  const A = Array.from({ length: d }, () => new Array(d).fill(0));
  const b = new Array(d).fill(0);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < d; j++) {
      b[j] += Z[i][j] * (y[i] - yMean);
      for (let l = 0; l < d; l++) A[j][l] += Z[i][j] * Z[i][l];
    }
  }
  for (let j = 0; j < d; j++) A[j][j] += lambda * n;
  const w = solveLinear(A, b);
  return { w, mean, sd, yMean };
}

function solveLinear(A, b) {
  const n = b.length;
  const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    [M[c], M[piv]] = [M[piv], M[c]];
    const p = M[c][c];
    if (Math.abs(p) < 1e-300) continue;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const fct = M[r][c] / p;
      for (let k = c; k <= n; k++) M[r][k] -= fct * M[c][k];
    }
  }
  return M.map((r, i) => (Math.abs(r[i]) > 1e-300 ? r[n] / r[i] : 0));
}

export function ridgePredict(model, row) {
  let s = model.yMean;
  for (let j = 0; j < row.length; j++) s += model.w[j] * (row[j] - model.mean[j]) / model.sd[j];
  return s;
}

export function r2Score(y, yhat) {
  const n = y.length;
  const m = y.reduce((a, b) => a + b, 0) / n;
  let ss = 0, st = 0;
  for (let i = 0; i < n; i++) { ss += (y[i] - yhat[i]) ** 2; st += (y[i] - m) ** 2; }
  return st > 0 ? 1 - ss / st : 0;
}
export function rmseScore(y, yhat) {
  let s = 0;
  for (let i = 0; i < y.length; i++) s += (y[i] - yhat[i]) ** 2;
  return Math.sqrt(s / y.length);
}

function linspace(a, b, n) { return Array.from({ length: n }, (_, i) => (n === 1 ? a : a + (b - a) * i / (n - 1))); }

/**
 * Run the sandbox.
 * options:
 *   deltaMu        unobserved mucosal friction shift on the test surface (default 0.08)
 *   noiseTrain     accelerometer noise sigma for training (m/s^2, default 0.05)
 *   noiseTest      accelerometer noise sigma for the noisy test (default 1.5)
 *   seed           default 8388
 *   nTrain, nTest  grid sizes
 */
export function runConfoundingSandbox(options = {}) {
  const deltaMu = options.deltaMu ?? 0.08;
  const noiseTrain = options.noiseTrain ?? 0.05;
  const noiseTest = options.noiseTest ?? 1.5;
  const seed = options.seed ?? 8388;
  const nTrain = options.nTrain ?? 14;
  const nTest = options.nTest ?? 8;
  const mu0 = options.mu ?? 0.28;
  const f = options.f ?? 20;

  const kTrain = linspace(30, 70, nTrain);
  const kInDist = linspace(32, 68, nTest);
  const kOOD = linspace(85, 120, nTest);

  let s = seed;
  const gen = (opts) => capsuleFeatures({ ...opts, seed: (s = (s + 7919) >>> 0) });

  const train = kTrain.map((k) => ({ k, row: featuresToRow(gen({ k, mu: mu0, f, plant: "compliant", noise: noiseTrain })) }));
  const model = ridgeFit(train.map((d) => d.row), train.map((d) => d.k), options.lambda ?? 1e-3);

  const evaluate = (ks, mu, noise, plant) => {
    const y = [], yhat = [], rows = [];
    for (const k of ks) {
      const ft = gen({ k, mu, f, plant, noise });
      const row = featuresToRow(ft);
      y.push(k); yhat.push(ridgePredict(model, row)); rows.push({ k, features: ft, predicted: yhat[yhat.length - 1] });
    }
    return { r2: r2Score(y, yhat), rmse: rmseScore(y, yhat), n: y.length, rows };
  };

  const clean = evaluate(kInDist, mu0, noiseTrain, "compliant");            // same plant, same surface
  const crossPlant = evaluate(kInDist, mu0, noiseTrain, "rigid");           // different plant, same surface
  const frictionShift = evaluate(kInDist, mu0 + deltaMu, noiseTrain, "rigid");
  const noisy = evaluate(kInDist, mu0, noiseTest, "rigid");
  const ood = evaluate(kOOD, mu0, noiseTrain, "rigid");
  const combined = evaluate(kOOD, mu0 + deltaMu, noiseTest, "rigid");

  return {
    schema: "micromotion.confounding/1",
    seed, deltaMu, noiseTrain, noiseTest, mu0, f,
    featureNames: FEATURE_NAMES,
    model: { type: "ridge", lambda: options.lambda ?? 1e-3, weights: Array.from(model.w) },
    trainingPlant: "compliant one-sided bumper (kb 1500 N/m, cb 0.55 N s/m), Coulomb friction",
    testPlant: "rigid one-sided impact (e = 0.6), Coulomb-Stribeck with mu_s = 1.15 mu_k",
    results: {
      cleanInDistribution: clean,
      crossPlantSameSurface: crossPlant,
      frictionShift,
      sensorNoise: noisy,
      outOfDistribution: ood,
      combinedConfounded: combined,
      // Append the pairwise trials after all original seeded draws to preserve the benchmark.
      frictionNoise: evaluate(kInDist, mu0 + deltaMu, noiseTest, "rigid"),
      frictionOod: evaluate(kOOD, mu0 + deltaMu, noiseTrain, "rigid"),
      noiseOod: evaluate(kOOD, mu0, noiseTest, "rigid"),
    },
    summary: {
      r2Clean: clean.r2,
      r2CrossPlant: crossPlant.r2,
      r2FrictionShift: frictionShift.r2,
      r2SensorNoise: noisy.r2,
      r2OOD: ood.r2,
      r2Combined: combined.r2,
    },
  };
}
