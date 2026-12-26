/**
 * sim-overlay.mjs — bench-to-sim overlay and live residual metrics.
 *
 * Aligns a tracked trajectory (Tracker / Bench / Figshare CSV or JSON) with a
 * simulated trajectory (Capsule / Live), using linear time resampling and
 * optional origin alignment, then reports RMSE, MAE, max absolute error,
 * signed net-travel bias and the time lag from normalised cross-correlation.
 *
 * Units: inputs carry their own units; pass { scale } to convert to a common
 * unit (e.g. mm). Outputs are in the common unit.
 */

/** Parse CSV text with a header row. Picks time and position columns by name or index. */
export function parseTrajectoryCSV(text, opts = {}) {
  const lines = String(text).split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length && !l.startsWith("#"));
  if (lines.length < 2) throw new Error("CSV needs a header and at least one data row");
  const split = (l) => l.split(/[,;\t]/).map((s) => s.trim());
  const header = split(lines[0]);
  const numericHeader = header.every((h) => h !== "" && Number.isFinite(Number(h)));
  const find = (names, fallback) => {
    if (typeof opts[fallback] === "number") return opts[fallback];
    if (typeof opts[fallback] === "string") return header.indexOf(opts[fallback]);
    const i = header.findIndex((h) => names.some((n) => h.toLowerCase().replace(/[^a-z]/g, "").startsWith(n)));
    return i;
  };
  let ti = numericHeader ? 0 : find(["t", "time"], "timeColumn");
  let xi = numericHeader ? 1 : find(["x", "position", "displacement", "distance"], "positionColumn");
  if (ti < 0) ti = 0;
  if (xi < 0) xi = 1;
  const rows = numericHeader ? lines : lines.slice(1);
  const t = [], x = [];
  for (const line of rows) {
    const c = split(line);
    const tv = Number(c[ti]), xv = Number(c[xi]);
    if (Number.isFinite(tv) && Number.isFinite(xv)) { t.push(tv); x.push(xv); }
  }
  return { t, x };
}

/** Normalise array-of-objects, {t, x}, {time, position} or CSV into {t, x} sorted by time. */
export function normalizeTrajectory(input, opts = {}) {
  let t, x;
  if (typeof input === "string") ({ t, x } = parseTrajectoryCSV(input, opts));
  else if (Array.isArray(input)) {
    if (input.length && typeof input[0] === "object") {
      const tk = opts.timeKey || ["t", "time", "time_s", "timestamp"].find((k) => k in input[0]);
      const xk = opts.positionKey || ["x", "position", "displacement", "d", "x_mm"].find((k) => k in input[0]);
      t = input.map((r) => Number(r[tk]));
      x = input.map((r) => Number(r[xk]));
    } else throw new TypeError("array input must be an array of {t, x} objects");
  } else if (input && typeof input === "object") {
    t = Array.from(input.t || input.time || []);
    x = Array.from(input.x || input.position || input.displacement || []);
  } else throw new TypeError("unsupported trajectory input");
  const scale = opts.scale ?? 1;
  const timeScale = opts.timeScale ?? 1;
  const pts = [];
  for (let i = 0; i < Math.min(t.length, x.length); i++) {
    if (Number.isFinite(t[i]) && Number.isFinite(x[i])) pts.push([t[i] * timeScale, x[i] * scale]);
  }
  pts.sort((a, b) => a[0] - b[0]);
  // drop duplicate timestamps (keep first)
  const tt = [], xx = [];
  for (const [a, b] of pts) { if (tt.length && a === tt[tt.length - 1]) continue; tt.push(a); xx.push(b); }
  if (tt.length < 2) throw new Error("trajectory needs at least two distinct samples");
  return { t: tt, x: xx };
}

/** Linear interpolation of trajectory at time t (clamped to the ends). */
export function interpLinear(tr, t) {
  const { t: ts, x: xs } = tr;
  if (t <= ts[0]) return xs[0];
  if (t >= ts[ts.length - 1]) return xs[xs.length - 1];
  let lo = 0, hi = ts.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (ts[mid] <= t) lo = mid; else hi = mid; }
  const a = (t - ts[lo]) / (ts[hi] - ts[lo]);
  return xs[lo] + a * (xs[hi] - xs[lo]);
}

function resample(tr, grid) { return grid.map((t) => interpLinear(tr, t)); }

function pearson(a, b) {
  const n = a.length;
  let ma = 0, mb = 0;
  for (let i = 0; i < n; i++) { ma += a[i]; mb += b[i]; }
  ma /= n; mb /= n;
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < n; i++) { const da = a[i] - ma, db = b[i] - mb; sab += da * db; saa += da * da; sbb += db * db; }
  return saa > 0 && sbb > 0 ? sab / Math.sqrt(saa * sbb) : 0;
}

/**
 * Compare bench and simulation trajectories.
 * options:
 *   originAlign   subtract each trace's value at the overlap start (default true)
 *   dt            resampling step (default: median bench sample interval)
 *   maxLag        max |lag| for cross-correlation in seconds (default 20% of overlap)
 *   timeOffset    shift applied to bench time before alignment (default 0)
 */
export function compareTrajectories(benchInput, simInput, options = {}) {
  const bench = normalizeTrajectory(benchInput, { scale: options.benchScale, timeScale: options.benchTimeScale });
  const sim = normalizeTrajectory(simInput, { scale: options.simScale, timeScale: options.simTimeScale });
  const off = options.timeOffset ?? 0;
  if (off) bench.t = bench.t.map((t) => t + off);
  const t0 = Math.max(bench.t[0], sim.t[0]);
  const t1 = Math.min(bench.t[bench.t.length - 1], sim.t[sim.t.length - 1]);
  if (!(t1 > t0)) throw new Error("trajectories do not overlap in time");
  let dt = options.dt;
  if (!dt) {
    const gaps = [];
    for (let i = 1; i < bench.t.length; i++) gaps.push(bench.t[i] - bench.t[i - 1]);
    gaps.sort((a, b) => a - b);
    dt = gaps[Math.floor(gaps.length / 2)];
  }
  // Bound the resampling grid for irregular or very high-rate imported logs.
  dt=Math.max(dt,(t1-t0)/4095)
  const n = Math.floor((t1 - t0) / dt + 1e-9) + 1;
  const grid = Array.from({ length: n }, (_, i) => t0 + i * dt);
  let b = resample(bench, grid);
  let s = resample(sim, grid);
  const originAlign = options.originAlign !== false;
  const b0 = b[0], s0 = s[0];
  if (originAlign) { b = b.map((v) => v - b0); s = s.map((v) => v - s0); }
  const residual = s.map((v, i) => v - b[i]);   // sim - bench
  let se = 0, ae = 0, mx = 0, bias = 0;
  for (const r of residual) { se += r * r; ae += Math.abs(r); if (Math.abs(r) > mx) mx = Math.abs(r); bias += r; }
  const rmse = Math.sqrt(se / n), mae = ae / n;
  const netBench = b[n - 1] - b[0];
  const netSim = s[n - 1] - s[0];

  // time-lag cross-correlation: lag > 0 means sim lags bench (sim(t) ~ bench(t - lag))
  const maxLag = options.maxLag ?? 0.2 * (t1 - t0);
  const maxK = Math.max(1, Math.min(n - 3, Math.round(maxLag / dt)));
  const corr = [];
  let bestK = 0, bestC = -Infinity;
  for (let k = -maxK; k <= maxK; k++) {
    const bb = [], ss = [];
    for (let i = 0; i < n; i++) {
      const j = i - k;
      if (j < 0 || j >= n) continue;
      ss.push(s[i]); bb.push(b[j]);
    }
    const c = bb.length > 2 ? pearson(ss, bb) : 0;
    corr.push({ lag: k * dt, r: c });
    if (c > bestC) { bestC = c; bestK = k; }
  }
  // parabolic refinement around the best lag
  let lag = bestK * dt;
  const idx = bestK + maxK;
  if (idx > 0 && idx < corr.length - 1) {
    const y0 = corr[idx - 1].r, y1 = corr[idx].r, y2 = corr[idx + 1].r;
    const den = y0 - 2 * y1 + y2;
    if (den < 0) lag += 0.5 * (y0 - y2) / den * dt;
  }
  return {
    schema: "micromotion.overlay/1",
    n, dt, tStart: t0, tEnd: t1, originAlign,
    rmse, mae, maxAbsError: mx,
    meanResidual: bias / n,
    netTravelBench: netBench,
    netTravelSim: netSim,
    netTravelBias: netSim - netBench,      // signed: positive => sim travels further
    timeLag: lag,
    timeLagCorrelation: bestC,
    series: { t: grid, bench: b, sim: s, residual },
    correlation: corr,
  };
}
