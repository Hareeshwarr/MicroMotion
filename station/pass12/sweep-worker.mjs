import { analyseFrequency, SOLVER_VERSION } from "../pass6/capsule-nonsmooth.mjs";
self.onmessage = (e) => {
  const { params = {}, fMin = 5, fMax = 60, fStep = 0.5 } = e.data || {};
  const t0 = performance.now();
  try {
    const freqs = [];
    for (let f = fMin; f <= fMax + 1e-9; f += fStep) freqs.push(Math.round(f * 1e9) / 1e9);
    const rows = [];
    freqs.forEach((f, i) => {
      const r = analyseFrequency(params, f, {});
      rows.push({ f: r.f, vMean: r.vMean, direction: r.direction, regime: r.regime, periodicity: r.periodicity, period: r.period,
        impactsPerPeriod: r.impactsPerPeriod, stickDuty: r.stickDuty });
      if (i % 4 === 0) self.postMessage({ type: "progress", done: i + 1, total: freqs.length });
    });
    self.postMessage({ type: "done", solver: SOLVER_VERSION, rows, ms: performance.now() - t0 });
  } catch (err) {
    self.postMessage({ type: "error", message: String((err && err.message) || err) });
  }
};
