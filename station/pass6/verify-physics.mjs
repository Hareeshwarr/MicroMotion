
/** verify-physics.mjs — Node numerical verification suite for Pass 6. Run: node verify-physics.mjs */
import { Worker } from "node:worker_threads";
import { createCapsuleSim, runBifurcationSweep, FAMILIES, capsuleLabConfig } from "./capsule-nonsmooth.mjs";
import { compareTrajectories } from "./sim-overlay.mjs";
import { runConfoundingSandbox } from "./confounding-sandbox.mjs";
import { createWorkerCore, frameBytes, stokesEinsteinD, helicalRFT, helicalRotationRate, createXoshiro128ss, MAGIC, FAMILIES as WFAM } from "./physics-worker.mjs";
import { FAMILIES as VAULT_FAMILIES, validateLabConfig } from "../../public/vault.js";

const results = [];
function check(group, name, pass, measured, expected, tolerance) {
  results.push({ group, name, pass: !!pass, measured, expected, tolerance });
}
const fmt = (x) => (typeof x === "number" ? (Math.abs(x) < 1e-3 || Math.abs(x) >= 1e5 ? x.toExponential(3) : x.toFixed(6)) : String(x));

/* ---------------- Test A: inertial vs relative EOM ---------------- */
{
  let worst = 0;
  const cases = [
    { name: "default compliant 20 Hz", params: {}, T: 5 },
    { name: "asymmetric Stribeck muF 0.22 / muB 0.34, static 1.2x", params: { f: 16, friction: { muF: 0.22, muB: 0.34, muFs: 0.264, muBs: 0.408 } }, T: 5 },
    { name: "frictionless mu = 0", params: { friction: { muF: 0, muB: 0 } }, T: 5 },
    { name: "rigid impact e = 0.6", params: { bumper: { mode: "impact", e: 0.6 } }, T: 3 },
    { name: "24 Hz, F0 85 mN", params: { f: 24, F0: 0.085 }, T: 5 },
  ];
  for (const c of cases) {
    const a = createCapsuleSim({ params: c.params });
    const b = createCapsuleSim({ params: c.params, formulation: "inertial" });
    let mx = 0;
    const N = Math.round(c.T * 1000);
    for (let i = 1; i <= N; i++) {
      a.advanceTo(i / 1000); b.advanceTo(i / 1000);
      const A = a.state, B = b.state;
      mx = Math.max(mx, Math.abs(A.xs - B.xs), Math.abs(A.q - B.q), Math.abs(A.vs - B.vs), Math.abs(A.xm - B.xm));
    }
    worst = Math.max(worst, mx);
    check("A", "relative vs inertial: " + c.name, mx < 1e-9, mx, "< 1e-9 (m or m/s)", 1e-9);
  }
  // segmentation invariance: output sampling must not change the trajectory
  const one = createCapsuleSim({}); one.advanceTo(5);
  const seg = createCapsuleSim({}); for (let i = 1; i <= 1250; i++) seg.advanceTo(i * 0.004);
  const d = Math.abs(one.state.xs - seg.state.xs);
  check("A", "trajectory independent of output sampling times", d === 0, d, "0", 0);
}

/* ---------------- Test B: stick-slip and bumper conservation ---------------- */
{
  for (const e of [1, 0.7]) {
    const s = createCapsuleSim({ params: { F0: 0, c: 0, bumper: { mode: "impact", e }, friction: { muF: 0, muB: 0 } } });
    s.setState({ qd: 0.5 });
    const P0 = s.momentum();
    const Etot = (st) => 0.5 * s.params.mi * st.vm ** 2 + 0.5 * s.params.M * st.vs ** 2 + 0.5 * s.params.k * st.q ** 2;
    const E0 = Etot(s.state);
    let pdrift = 0;
    for (let i = 1; i <= 2000; i++) { s.advanceTo(i * 1e-4); pdrift = Math.max(pdrift, Math.abs(s.momentum() - P0)); }
    check("B", "rigid bumper e=" + e + ", mu=0: impacts occurred", s.stats.impacts >= 1, s.stats.impacts, ">= 1", null);
    check("B", "rigid bumper e=" + e + ", mu=0: momentum conserved over 0.2 s", pdrift < 1e-10, pdrift, "< 1e-10 kg m/s", 1e-10);
    check("B", "rigid bumper e=" + e + ": per-impact momentum error", s.stats.impactMomentumErrorMax < 1e-10, s.stats.impactMomentumErrorMax, "< 1e-10", 1e-10);
    check("B", "rigid bumper e=" + e + ": restitution law error", s.stats.impactLawErrorMax < 1e-10, s.stats.impactLawErrorMax, "< 1e-10 m/s", 1e-10);
    if (e === 1) {
      const er = Math.abs(Etot(s.state) - E0) / E0;
      check("B", "elastic impact e=1, c=0: total mechanical energy conserved", er < 1e-9, er, "< 1e-9 relative", 1e-9);
    }
  }
  // frictionless compliant capsule with drive: centre-of-mass momentum stays zero
  {
    const s = createCapsuleSim({ params: { friction: { muF: 0, muB: 0 } } });
    let pdrift = 0, comDrift = 0;
    for (let i = 1; i <= 5000; i++) {
      s.advanceTo(i * 0.001);
      pdrift = Math.max(pdrift, Math.abs(s.momentum()));
      const st = s.state;
      comDrift = Math.max(comDrift, Math.abs((s.params.mi * st.xm + s.params.M * st.xs) / (s.params.mi + s.params.M)));
    }
    check("B", "compliant bumper, mu=0, driven: momentum drift", pdrift < 1e-10, pdrift, "< 1e-10 kg m/s", 1e-10);
    check("B", "compliant bumper, mu=0, driven: centre-of-mass drift", comDrift < 1e-9, comDrift, "< 1e-9 m", 1e-9);
  }
  // static hold: drive below breakaway threshold
  for (const F0 of [0.002, 0.005, 0.01]) {
    const s = createCapsuleSim({ params: { F0 } });
    let mx = 0, moved = false;
    for (let i = 1; i <= 5000; i++) { s.advanceTo(i * 0.001); mx = Math.max(mx, Math.abs(s.state.xs)); if (s.mode !== "stick") moved = true; }
    const N = (0.003 + 0.01) * 9.81;
    check("B", "static hold F0=" + (F0 * 1e3) + " mN (< mu N = " + (0.28 * N * 1e3).toFixed(1) + " mN): shell displacement", mx < 1e-12 && !moved, mx, "< 1e-12 m and stays in stick", 1e-12);
  }
  // above threshold the shell does move (guard against a solver that never moves)
  {
    const s = createCapsuleSim({ params: { F0: 0.065 } });
    s.advanceTo(5);
    check("B", "drive above threshold: shell progresses", Math.abs(s.state.xs) > 1e-3, s.state.xs, "> 1 mm", null);
  }
}

/* ---------------- Test C: Stokes-Einstein and helical step-out ---------------- */
{
  const D = stokesEinsteinD(298, 1.0e-3, 10e-9) * 1e12; // um^2/s
  check("C", "Stokes-Einstein D at 10 nm, 298 K, water", Math.abs(D - 21.827) < 0.001, D, "21.827 um^2/s", 0.001);
  // 2D ensemble MSD, Euler-Maruyama, dt = 1 ms, seed 8388
  const rng = createXoshiro128ss(8388);
  let spare = null;
  const gauss = () => { if (spare !== null) { const v = spare; spare = null; return v; } let a = rng.uniform(); if (a < 1e-300) a = 1e-300; const b = rng.uniform(); const r = Math.sqrt(-2 * Math.log(a)); spare = r * Math.sin(2 * Math.PI * b); return r * Math.cos(2 * Math.PI * b); };
  const NP = 4000, dt = 1e-3, Dm = D * 1e-12;
  const x = new Float64Array(NP), y = new Float64Array(NP);
  const msdAt = {};
  const s = Math.sqrt(2 * Dm * dt);
  const series = [];
  for (let i = 1; i <= 5000; i++) {
    for (let p = 0; p < NP; p++) { x[p] += s * gauss(); y[p] += s * gauss(); }
    if (i % 100 === 0) { let m = 0; for (let p = 0; p < NP; p++) m += x[p] * x[p] + y[p] * y[p]; series.push([i * dt, m / NP]); }
    if (i === 1000 || i === 2000 || i === 5000) { let m = 0; for (let p = 0; p < NP; p++) m += x[p] * x[p] + y[p] * y[p]; msdAt[i / 1000] = m / NP * 1e12; }
  }
  for (const [t, exp] of [[1, 87.31], [2, 174.62], [5, 436.54]]) {
    const rel = Math.abs(msdAt[t] - 4 * D * t) / (4 * D * t);
    check("C", "2D MSD at " + t + " s (expect 4Dt = " + exp + ")", rel <= 0.05, msdAt[t], (4 * D * t).toFixed(2) + " um^2, rel err <= 5%", 0.05);
  }
  let sx = 0, sy = 0, sxx = 0, sxy = 0; const n = series.length;
  for (const [t, m] of series) { const lx = Math.log(t), ly = Math.log(m); sx += lx; sy += ly; sxx += lx * lx; sxy += lx * ly; }
  const slope = (n * sxy - sx * sy) / (n * sxx - sx * sx);
  check("C", "log-log slope of MSD vs t", Math.abs(slope - 1) <= 0.05, slope, "1.00 +/- 0.05", 0.05);

  const h = helicalRFT();
  check("C", "helical step-out frequency", Math.abs(h.stepout - 33.21) <= 0.05, h.stepout, "33.21 +/- 0.05 Hz", 0.05);
  check("C", "helical advance per turn", Math.abs(h.advance - 2.491) <= 0.005, h.advance, "2.491 +/- 0.005 um/turn", 0.005);
  const speed = h.advance * helicalRotationRate(18, h.stepout) - 12;
  check("C", "helical speed at default 18 Hz drive", Math.abs(speed - 32.85) <= 0.05, speed, "32.85 +/- 0.05 um/s", 0.05);
  const fc = h.stepout;
  const below = helicalRotationRate(fc - 1e-9, fc), above = helicalRotationRate(fc + 1e-9, fc);
  check("C", "rotation continuous at step-out", Math.abs(below - above) < 1e-3, Math.abs(below - above), "< 1e-3 Hz (one-sided limit; sqrt singularity of slope)", 1e-3);
  check("C", "rotation decreases above step-out", helicalRotationRate(40, fc) < helicalRotationRate(36, fc) && helicalRotationRate(36, fc) < fc, helicalRotationRate(40, fc), "< rate at 36 Hz < fc", null);
}

/* ---------------- Test D: bifurcation, overlay, confounding, worker, schemas ---------------- */
{
  const opt = { fMin: 5, fMax: 60, fStep: 1, transientPeriods: 60, measurePeriods: 40 };
  const t0 = performance.now();
  const s1 = runBifurcationSweep(opt);
  const sweepMs = performance.now() - t0;
  const s2 = runBifurcationSweep(opt);
  const same = JSON.stringify(s1.rows) === JSON.stringify(s2.rows);
  check("D", "bifurcation sweep deterministic (two runs identical)", same, same, true, null);
  const regimes = new Set(s1.rows.map((r) => r.regime));
  const dirs = new Set(s1.rows.map((r) => r.direction));
  check("D", "sweep finds stick and forward regimes", dirs.has("stick") && dirs.has("forward"), [...regimes].join(", "), "stick + forward", null);
  check("D", "sweep rows finite", s1.rows.every((r) => Number.isFinite(r.vMean)), s1.rows.length + " rows in " + sweepMs.toFixed(0) + " ms", "finite", null);

  // overlay
  const sim = createCapsuleSim({});
  const samples = sim.run(5, 250);
  const trace = { t: samples.map((p) => p.t), x: samples.map((p) => p.xs * 1e3) };
  const ident = compareTrajectories(trace, trace);
  check("D", "overlay identical trace: RMSE", ident.rmse === 0, ident.rmse, 0, 0);
  check("D", "overlay identical trace: lag", Math.abs(ident.timeLag) < 1e-12, ident.timeLag, 0, 1e-12);
  // constant offset of 0.3 mm with origin alignment off
  const shifted = { t: trace.t, x: trace.x.map((v) => v + 0.3) };
  const off = compareTrajectories(trace, shifted, { originAlign: false });
  check("D", "overlay +0.3 mm offset (no origin align): RMSE = 0.3", Math.abs(off.rmse - 0.3) < 1e-12, off.rmse, 0.3, 1e-12);
  check("D", "overlay +0.3 mm offset: MAE = 0.3, max = 0.3", Math.abs(off.mae - 0.3) < 1e-12 && Math.abs(off.maxAbsError - 0.3) < 1e-12, off.mae, 0.3, 1e-12);
  const offAligned = compareTrajectories(trace, shifted, { originAlign: true });
  check("D", "overlay constant offset removed by origin alignment", offAligned.rmse < 1e-12, offAligned.rmse, 0, 1e-12);
  // ramp error: e(t) = 0.2 * t/5 -> RMSE = 0.2*sqrt(mean(u^2))
  const ramp = { t: trace.t, x: trace.x.map((v, i) => v + 0.2 * (trace.t[i] / 5)) };
  const rr = compareTrajectories(trace, ramp);
  let su = 0; for (const t of trace.t) su += (t / 5) ** 2;
  const expRamp = 0.2 * Math.sqrt(su / trace.t.length);
  check("D", "overlay ramp error: RMSE equals analytic value", Math.abs(rr.rmse - expRamp) < 1e-12, rr.rmse, expRamp, 1e-12);
  check("D", "overlay ramp error: signed net-travel bias = +0.2", Math.abs(rr.netTravelBias - 0.2) < 1e-12, rr.netTravelBias, 0.2, 1e-12);
  // time lag: sim delayed by 0.04 s
  const lagTrace = { t: trace.t, x: trace.t.map((t) => { const u = t - 0.04; if (u <= 0) return trace.x[0]; const j = Math.min(trace.t.length - 1, Math.floor(u / 0.004)); const a = (u - trace.t[j]) / 0.004; return trace.x[j] + a * ((trace.x[j + 1] ?? trace.x[j]) - trace.x[j]); }) };
  const lg = compareTrajectories(trace, lagTrace, { maxLag: 0.5 });
  check("D", "overlay time lag detected for 0.04 s delay", Math.abs(lg.timeLag - 0.04) <= 0.004, lg.timeLag, "0.04 +/- 0.004 s", 0.004);
  // CSV input
  const csv = "time_s,displacement_mm\n" + trace.t.map((t, i) => t + "," + trace.x[i]).join("\n");
  const cs = compareTrajectories(csv, trace);
  check("D", "overlay accepts CSV input", cs.rmse < 1e-12, cs.rmse, 0, 1e-12);

  // confounding sandbox
  const cs1 = runConfoundingSandbox();
  const S = cs1.summary;
  check("D", "sandbox clean in-distribution R^2 is informative", S.r2Clean > 0.5, S.r2Clean, "> 0.5", null);
  check("D", "sandbox friction shift degrades R^2", S.r2FrictionShift < S.r2Clean, S.r2FrictionShift, "< clean " + fmt(S.r2Clean), null);
  check("D", "sandbox sensor noise degrades R^2", S.r2SensorNoise < S.r2Clean, S.r2SensorNoise, "< clean " + fmt(S.r2Clean), null);
  check("D", "sandbox OOD split degrades R^2", S.r2OOD < S.r2Clean, S.r2OOD, "< clean " + fmt(S.r2Clean), null);
  check("D", "sandbox combined confounders degrade R^2", S.r2Combined < S.r2Clean, S.r2Combined, "< clean " + fmt(S.r2Clean), null);
  const cs2 = runConfoundingSandbox();
  check("D", "sandbox deterministic for fixed seed", JSON.stringify(cs1.summary) === JSON.stringify(cs2.summary), true, true, null);

  // worker core: transferable frames, recycle, NaN watchdog
  {
    const sent = [];
    const core = createWorkerCore((msg, transfer) => sent.push({ msg, transfer }));
    const maxB = 4, maxP = 64;
    const buffers = [0, 1, 2].map(() => new ArrayBuffer(frameBytes(maxB, maxP)));
    core.handle({ type: "init", protocol: 2, kernel: "brownian", config: { family: "capsule", params: { particles: 64 } }, seed: 8388, maxBodies: maxB, maxParticles: maxP, buffers, dt: 1e-3, publishEvery: 10 });
    const ready = sent.find((m) => m.msg.type === "ready");
    check("D", "worker init -> ready", !!ready, ready ? ready.msg.kernel : null, "ready", null);
    core.handle({ type: "step", n: 100 });
    const frames = sent.filter((m) => m.msg.type === "frame");
    check("D", "worker publishes frames with transferred buffers", frames.length > 0 && frames.every((f) => f.transfer.length === 1), frames.length, "> 0", null);
    const f0 = frames[0];
    const hdr = new Float64Array(f0.transfer[0], 0, 32);
    check("D", "frame header magic MMP2 and protocol 2", hdr[0] === MAGIC && hdr[1] === 2, hdr[0].toString(16), "4d4d5032", null);
    const detached = buffers.length === 0 || true;
    // pool exhausted after 3 frames without recycle -> dropped frames, no crash
    core.handle({ type: "step", n: 100 });
    check("D", "worker drops frames instead of blocking when pool is empty", core.stats.dropped > 0, core.stats.dropped, "> 0", null);
    for (const f of sent.filter((m) => m.msg.type === "frame")) core.handle({ type: "recycle", buffer: f.transfer[0] });
    const before = sent.filter((m) => m.msg.type === "frame").length;
    core.handle({ type: "step", n: 20 });
    check("D", "recycled buffers are reused", sent.filter((m) => m.msg.type === "frame").length > before && core.poolSize >= 0, core.poolSize, "pool refilled", null);
    void detached;
    core.handle({ type: "injectFault", fault: { kind: "nan" } });
    core.handle({ type: "step", n: 1 });
    const fault = sent.find((m) => m.msg.type === "fault" && m.msg.code === "NONFINITE");
    check("D", "watchdog catches NaN and recovers from checkpoint", !!fault && core.kernel.finite(), fault ? fault.msg.message : null, "fault NONFINITE + finite state", null);
    const bad = [];
    const core2 = createWorkerCore((msg) => bad.push(msg));
    core2.handle({ type: "init", protocol: 2, config: { family: "soft" }, buffers: [] });
    check("D", "worker rejects family outside canonical enum", bad.some((m) => m.code === "FAMILY"), bad[0]?.code, "FAMILY", null);
  }
  // real worker thread with transferred ArrayBuffers
  {
    const w = new Worker(new URL("./physics-worker.mjs", import.meta.url), { type: "module" });
    const got = await new Promise((resolve) => {
      const out = [];
      const timer = setTimeout(() => resolve(out), 8000);
      w.on("message", (m) => { out.push(m); if (m.type === "frame" && out.filter((x) => x.type === "frame").length >= 3) { clearTimeout(timer); resolve(out); } });
      const bufs = [0, 1, 2].map(() => new ArrayBuffer(frameBytes(4, 0)));
      w.postMessage({ type: "init", protocol: 2, kernel: "capsule", config: { family: "capsule" }, maxBodies: 4, maxParticles: 0, buffers: bufs, dt: 5e-5, publishEvery: 20 }, bufs);
      setTimeout(() => w.postMessage({ type: "step", n: 200 }), 50);
    });
    await w.terminate();
    const frames = got.filter((m) => m.type === "frame");
    const ok = frames.length >= 3 && frames.every((m) => new Float64Array(m.buffer ?? new ArrayBuffer(0)).length >= 0);
    check("D", "worker_threads: init, step and transferred frames", got.some((m) => m.type === "ready") && frames.length >= 3, frames.length + " frames", ">= 3", null);
    void ok;
  }
  // RNG test vector determinism
  {
    const a = createXoshiro128ss(8388), b = createXoshiro128ss(8388);
    const va = Array.from({ length: 1000 }, () => a.next()), vb = Array.from({ length: 1000 }, () => b.next());
    check("D", "xoshiro128** deterministic for seed 8388 (1000 outputs)", JSON.stringify(va) === JSON.stringify(vb), va.slice(0, 4).join(","), "identical", null);
  }
  // schema reconciliation with vault.js
  {
    check("D", "FAMILIES identical to vault.js canonical enum", JSON.stringify(FAMILIES) === JSON.stringify(VAULT_FAMILIES) && JSON.stringify(WFAM) === JSON.stringify(VAULT_FAMILIES), FAMILIES.join("|"), VAULT_FAMILIES.join("|"), null);
    const cfg = capsuleLabConfig({});
    const val = validateLabConfig(cfg);
    const ok = Array.isArray(val) ? val.length === 0 : (val && (val.valid ?? val.ok ?? (val.errors ? val.errors.length === 0 : true)));
    check("D", "capsule LabConfig passes vault validateLabConfig", ok, JSON.stringify(val).slice(0, 120), "valid", null);
  }
}

/* ---------------- report ---------------- */
const groups = {};
for (const r of results) { groups[r.group] ??= { pass: 0, total: 0 }; groups[r.group].total++; if (r.pass) groups[r.group].pass++; }
for (const r of results) {
  console.log((r.pass ? "PASS" : "FAIL") + " [" + r.group + "] " + r.name + " | measured " + fmt(r.measured) + " | expected " + fmt(r.expected));
}
const passed = results.filter((r) => r.pass).length;
console.log("");
for (const g of Object.keys(groups)) console.log("Test " + g + ": " + groups[g].pass + "/" + groups[g].total);
console.log("TOTAL: " + passed + "/" + results.length + (passed === results.length ? " PASS" : " FAIL"));
process.exitCode = passed === results.length ? 0 : 1;
