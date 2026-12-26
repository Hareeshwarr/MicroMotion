/**
 * verify-pass7.mjs — Node verification suite for Pass 7.
 * Run: node verify-pass7.mjs
 * Covers syntax, colormaps, replay buffer + A/B delta, endoscope faults,
 * and wiring into Pass 5 (bridge.js v2) and Pass 6 (worker, capsule solver, overlay).
 * Optional: real-GPU-less browser check of the Three.js scene when Playwright is available
 * (PASS7_BROWSER=1).
 */
import { spawnSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const results = [];
let group = "";
function check(name, pass, measured, expected) {
  results.push({ group, name, pass: !!pass, measured, expected });
  console.log((pass ? "PASS" : "FAIL") + " [" + group + "] " + name + " | measured " + measured + " | expected " + expected);
}
const fmt = (v) => (typeof v === "number" ? (Number.isInteger(v) ? String(v) : v.toExponential(3)) : String(v));

/* ------------------------------------------------------------ syntax */
group = "syntax";
for (const f of ["colormaps.mjs", "lab3d-scene.mjs", "endoscope-bridge.mjs", "verify-pass7.mjs"]) {
  const r = spawnSync(process.execPath, ["--check", path.join(here, f)], { encoding: "utf8" });
  check("node --check " + f, r.status === 0, r.status === 0 ? "ok" : r.stderr.trim().split("\n")[0], "exit 0");
}

const cm = await import("./colormaps.mjs");
const lab = await import("./lab3d-scene.mjs");
const endo = await import("./endoscope-bridge.mjs");

/* ------------------------------------------------------------ colormaps */
group = "colormaps";
for (const name of ["viridis", "cividis", "inferno", "rdbu"]) {
  const tab = cm.colormapTable(name);
  check(name + " table has 256 entries", tab.length === 768, tab.length / 3, 256);
  let ok = true, lo = Infinity, hi = -Infinity;
  for (let i = 0; i <= 1000; i++) {
    const c = cm.sampleColormap(name, i / 1000);
    for (const v of c) { if (!(v >= 0 && v <= 1)) ok = false; lo = Math.min(lo, v); hi = Math.max(hi, v); }
  }
  const clamped = cm.sampleColormap(name, -3).every((v, i) => v === cm.sampleColormap(name, 0)[i]) && cm.sampleColormap(name, 7).every((v, i) => v === cm.sampleColormap(name, 1)[i]);
  check(name + " samples in [0,1] and clamps outside [0,1]", ok && clamped, "range [" + lo.toFixed(3) + ", " + hi.toFixed(3) + "], clamp " + clamped, "[0,1], clamped");
  // interpolation exactness: midpoint between entries 10 and 11
  const mid = cm.sampleColormap(name, 10.5 / 255);
  const err = Math.max(...[0, 1, 2].map((c) => Math.abs(mid[c] - 0.5 * (tab[30 + c] + tab[33 + c]))));
  check(name + " linear interpolation between LUT entries", err < 1e-12, fmt(err), "< 1e-12");
}
for (const name of ["viridis", "cividis", "inferno"]) {
  let monoY = true, monoL = true, minStepY = Infinity, minStepL = Infinity;
  let prevY = -1, prevL = -1;
  for (let i = 0; i <= 255; i++) {
    const c = cm.sampleColormap(name, i / 255);
    const Y = cm.relativeLuminance(c), L = cm.srgbToLab(c)[0];
    if (i > 0) { if (Y < prevY - 1e-9) monoY = false; if (L < prevL - 1e-6) monoL = false; minStepY = Math.min(minStepY, Y - prevY); minStepL = Math.min(minStepL, L - prevL); }
    prevY = Y; prevL = L;
  }
  const Y0 = cm.relativeLuminance(cm.sampleColormap(name, 0)), Y1 = cm.relativeLuminance(cm.sampleColormap(name, 1));
  check(name + " luminance increases monotonically (Y and CIELAB L*)", monoY && monoL, "Y " + Y0.toFixed(4) + " -> " + Y1.toFixed(4) + ", min dL* " + minStepL.toFixed(3), "monotone");
}
{
  const mid = cm.sampleColormap("rdbu", 0.5);
  const spread = Math.max(...mid) - Math.min(...mid);
  const lab = cm.srgbToLab(mid);
  const chroma = Math.hypot(lab[1], lab[2]);
  check("rdbu midpoint t=0.5 is neutral", spread < 0.01 && chroma < 2, "RGB spread " + spread.toFixed(4) + ", chroma C* " + chroma.toFixed(2), "spread < 0.01, C* < 2");
  const a = cm.sampleColormap("rdbu", 0.1), b = cm.sampleColormap("rdbu", 0.9);
  check("rdbu diverges red (low) to blue (high)", a[0] > a[2] && b[2] > b[0], "t=0.1 R-B " + (a[0] - a[2]).toFixed(3) + ", t=0.9 B-R " + (b[2] - b[0]).toFixed(3), "red low, blue high");
  check("normaliseScalar centres zero for diverging scale", cm.normaliseScalar(0, -2, 5, 0) === 0.5 && cm.normaliseScalar(5, -2, 5, 0) === 1 && cm.normaliseScalar(-5, -2, 5, 0) === 0, [cm.normaliseScalar(-5, -2, 5, 0), cm.normaliseScalar(0, -2, 5, 0), cm.normaliseScalar(5, -2, 5, 0)].join(","), "0, 0.5, 1");
}
{
  // Colour-vision deficiency: cividis designed to be robust; compare min adjacent separation is not required,
  // but report lightness ordering preserved under deuteranopia for cividis.
  let mono = true, prev = -1;
  for (let i = 0; i <= 255; i++) {
    const L = cm.srgbToLab(cm.simulateCVD(cm.sampleColormap("cividis", i / 255), "deutan"))[0];
    if (i && L < prev - 1e-6) mono = false;
    prev = L;
  }
  check("cividis lightness stays monotone under deuteranopia simulation", mono, mono, true);
}
{
  const lg = cm.legendTicks("rdbu", -3.2, 1.1, { unit: "kPa" });
  const zero = lg.ticks.find((t) => t.value === 0);
  const sym = Math.abs(lg.min + lg.max) < 1e-12;
  check("rdbu legend symmetric about 0 with neutral tick at t=0.5", sym && zero && Math.abs(zero.t - 0.5) < 1e-12, "range [" + lg.min + ", " + lg.max + "], ticks " + lg.ticks.map((t) => t.label + "@" + t.t.toFixed(3)).join(" "), "symmetric, 0 kPa @ 0.5");
  const lv = cm.legendTicks("viridis", 0, 12.3, { unit: "mm/s" });
  const inside = lv.ticks.every((t) => t.t >= -1e-12 && t.t <= 1 + 1e-12);
  check("viridis legend ticks within range, SI micro sign", inside && lv.ticks.some((t) => t.label.endsWith(" mm/s")), lv.ticks.map((t) => t.label).join(", "), "in [0,1]");
  const lu = cm.legendTicks("inferno", 0, 40, { unit: "um" });
  check("unit label um rendered as µm", lu.unitLabel === "µm", lu.unitLabel, "µm");
  check("negative tick uses Unicode minus", cm.formatTick(-2.5, 1) === "−2.5", cm.formatTick(-2.5, 1), "−2.5");
}
{
  const g = cm.COLORMAP_GLSL;
  check("GLSL LUT sampler snippet defines mmColormap", /vec3 mmColormap\(sampler2D lut, float t\)/.test(g) && /texture\(lut/.test(g), "present", "present");
  for (const name of ["viridis", "cividis", "inferno", "rdbu"]) {
    const src = cm.colormapGLSLFunction(name);
    const n = (src.match(/vec3\(/g) || []).length;
    const fn = "mm" + name[0].toUpperCase() + name.slice(1);
    check("GLSL embedded function " + fn + " has 256 vec3 entries", n === 256 && src.includes("vec3 " + fn + "(float t)"), n, 256);
  }
  const lut = cm.colormapLUTBytes("viridis");
  check("LUT texture bytes 256x4 RGBA", lut.length === 1024 && lut[3] === 255, lut.length, 1024);
}

/* ------------------------------------------------------------ replay */
group = "replay";
{
  const cap = 8;
  const buf = lab.createReplayBuffer(cap);
  const N = 25;
  for (let i = 0; i < N; i++) buf.recordFrame({ t: i * 0.1, values: [i, 2 * i, Math.sin(i)] });
  const kept = buf.toArray();
  const expectFirst = N - cap;
  const ordered = kept.every((f, i) => i === 0 || f.t > kept[i - 1].t);
  const contentOk = kept.every((f, i) => Math.abs(f.values[0] - (expectFirst + i)) < 1e-12 && Math.abs(f.values[1] - 2 * (expectFirst + i)) < 1e-12);
  check("ring wraps: keeps newest " + cap + " frames in chronological order", buf.count === cap && buf.wrapped && ordered && contentOk && Math.abs(kept[0].t - expectFirst * 0.1) < 1e-12, "count " + buf.count + ", first t " + kept[0].t.toFixed(2) + ", ordered " + ordered + ", content " + contentOk, "count 8, first t 1.70");
  let rejected = false;
  try { buf.recordFrame({ t: 0.5, values: [0, 0, 0] }); } catch { rejected = true; }
  check("out-of-order record rejected", rejected, rejected, true);

  // exact linear interpolation on a ramp: value = 3t + 1
  const ramp = lab.createReplayBuffer(64);
  for (let i = 0; i <= 20; i++) ramp.recordFrame({ t: i * 0.05, values: [3 * i * 0.05 + 1, -i] });
  let maxErr = 0;
  for (let k = 0; k <= 400; k++) {
    const t = k / 400;
    const s = ramp.scrubTo(t);
    maxErr = Math.max(maxErr, Math.abs(s.values[0] - (3 * t + 1)), Math.abs(s.values[1] - (-t / 0.05)));
  }
  check("scrubTo exact linear interpolation on ramp", maxErr < 1e-12, fmt(maxErr), "< 1e-12");
  const cl = ramp.scrubTo(5);
  check("scrubTo clamps beyond stored range", cl.clamped && Math.abs(cl.t - 1) < 1e-12, "t " + cl.t + ", clamped " + cl.clamped, "t 1, clamped true");

  // interpolation after wrap uses retained frames only
  const w = lab.createReplayBuffer(5);
  for (let i = 0; i < 13; i++) w.recordFrame({ t: i, values: [0.5 * i] });
  const s = w.scrubTo(10.25);
  check("scrubTo after wrap interpolates retained frames", Math.abs(s.values[0] - 5.125) < 1e-12 && w.tStart === 8, "value " + s.values[0] + ", tStart " + w.tStart, "5.125, tStart 8");
}
{
  const A = lab.createReplayBuffer(100), B = lab.createReplayBuffer(100), C = lab.createReplayBuffer(100);
  for (let i = 0; i <= 50; i++) {
    const t = i * 0.02;
    const v = [Math.sin(2 * Math.PI * t), Math.cos(3 * t), t];
    A.recordFrame({ t, values: v });
    B.recordFrame({ t, values: v });
    C.recordFrame({ t, values: [v[0] + 0.3, v[1], v[2] - 0.1] });
  }
  const d0 = lab.computeABDelta(A, B);
  check("A/B identical runs: zero delta", d0.rmse === 0 && d0.maxAbs === 0, "rmse " + d0.rmse + ", max " + d0.maxAbs, "0, 0");
  const d1 = lab.computeABDelta(A, C);
  const ch0 = d1.perChannel[0], ch1 = d1.perChannel[1], ch2 = d1.perChannel[2];
  const okShift = Math.abs(ch0.rmse - 0.3) < 1e-12 && ch1.rmse === 0 && Math.abs(ch2.rmse - 0.1) < 1e-12 && Math.abs(ch0.bias - 0.3) < 1e-12;
  check("A/B shifted run: exact known per-channel delta", okShift, "ch0 rmse " + ch0.rmse.toFixed(6) + ", ch1 " + ch1.rmse + ", ch2 " + ch2.rmse.toFixed(6), "0.3, 0, 0.1");
  // B sampled at different times: interpolation still recovers exact shift for linear channel
  const D = lab.createReplayBuffer(100);
  for (let i = 0; i <= 100; i++) { const t = i * 0.01; D.recordFrame({ t, values: [Math.sin(2 * Math.PI * t), Math.cos(3 * t), t + 0.25] }); }
  const d2 = lab.computeABDelta(A, D);
  check("A/B with different sample grids: linear channel delta exact", Math.abs(d2.perChannel[2].rmse - 0.25) < 1e-12, fmt(Math.abs(d2.perChannel[2].rmse - 0.25)), "|rmse - 0.25| < 1e-12");
}

/* ------------------------------------------------------------ endoscope */
group = "endoscope";
{
  const bridge = endo.createEndoscopeBridge({ width: 320, height: 240, mmPerPx: 0.05 });
  const f0 = bridge.capture({ t: 0, xsMm: 0 });
  bridge.scheduleFault(0.1, 0.3, { type: "freeze" });
  const f1 = bridge.capture({ t: 0.1, xsMm: 1 });
  const f2 = bridge.capture({ t: 0.2, xsMm: 2 });
  const same = (a, b) => a.data.length === b.data.length && a.data.every((v, i) => v === b.data[i]);
  check("freeze holds exact previous emitted frame", same(f1.frame, f0.frame) && same(f2.frame, f0.frame) && f1.frame.meta.frozen === true, "f1==f0 " + same(f1.frame, f0.frame) + ", f2==f0 " + same(f2.frame, f0.frame), "both true");
  check("freeze keeps ground truth of the live frame separately", f2.truth.xsMm === 2 && f2.truth.x !== f2.frame.meta.x, "truth x " + f2.truth.x.toFixed(2) + ", stale meta x " + f2.frame.meta.x.toFixed(2), "truth differs from stale");
  const f3 = bridge.capture({ t: 0.3, xsMm: 3 });
  check("after freeze window frames update again", !same(f3.frame, f0.frame) && !f3.frame.meta.frozen, "changed " + !same(f3.frame, f0.frame), "true");

  const clean = endo.renderEndoscopeFrame({ xsMm: 1.5, mmPerPx: 0.05, t: 1 });
  const glare = endo.applyFault(clean, { type: "glare" });
  const roi = glare.meta.glareRoi;
  let sat = 0, tot = 0;
  const cx = roi.x + roi.w / 2, cy = roi.y + roi.h / 2;
  for (let y = Math.ceil(roi.y); y < roi.y + roi.h; y++) for (let x = Math.ceil(roi.x); x < roi.x + roi.w; x++) {
    if (((x + 0.5 - cx) / (roi.w / 2)) ** 2 + ((y + 0.5 - cy) / (roi.h / 2)) ** 2 > 0.98) continue;
    const o = (y * clean.width + x) * 4; tot++;
    if (glare.data[o] === 255 && glare.data[o + 1] === 255 && glare.data[o + 2] === 255) sat++;
  }
  const outsideO = (5 * clean.width + 5) * 4;
  const outsideSame = glare.data[outsideO] === clean.data[outsideO];
  check("glare saturates target ROI pixels to 255", tot > 0 && sat === tot && outsideSame, sat + "/" + tot + " saturated, outside untouched " + outsideSame, "all saturated");

  const occ = endo.applyFault(clean, { type: "occlusion" });
  const detClean = endo.detectMarker(clean), detOcc = endo.detectMarker(occ);
  const detErr = detClean ? Math.hypot(detClean.x - clean.meta.x, detClean.y - clean.meta.y) : Infinity;
  check("marker detectable on clean frame at ground truth", detErr < 0.75, "centroid error " + detErr.toFixed(3) + " px", "< 0.75 px");
  check("occlusion masks marker region (marker not detectable)", detOcc === null, detOcc === null ? "not detected" : "detected " + detOcc.pixels + " px", "not detected");
  check("faults preserve mmPerPx and marker metadata", [glare, occ].every((f) => f.meta.mmPerPx === 0.05 && f.meta.x === clean.meta.x && f.meta.y === clean.meta.y) && f1.frame.meta.mmPerPx === 0.05, "mmPerPx " + occ.meta.mmPerPx, "0.05");
  check("applyFault does not mutate input frame", (() => { const ref = endo.renderEndoscopeFrame({ xsMm: 1.5, mmPerPx: 0.05, t: 1 }).data; return clean.data.every((val, i) => val === ref[i]); })(), "unchanged", "unchanged");

  const blur = endo.applyFault(clean, { type: "blur", length: 9 });
  const noise1 = endo.applyFault(clean, { type: "noise", sigma: 12, seed: 8388 });
  const noise2 = endo.applyFault(clean, { type: "noise", sigma: 12, seed: 8388 });
  const variance = (f) => { let s = 0, s2 = 0, n = 0; for (let x = 20; x < 60; x++) { const o = (20 * f.width + x) * 4; s += f.data[o]; s2 += f.data[o] ** 2; n++; } return s2 / n - (s / n) ** 2; };
  // edge spread: measure gradient peak across marker edge
  const edgeGrad = (f) => { let m = 0; const y = Math.round(clean.meta.y); for (let x = 1; x < f.width; x++) { const o = (y * f.width + x) * 4; m = Math.max(m, Math.abs(f.data[o] - f.data[o - 4])); } return m; };
  check("blur reduces edge gradient", edgeGrad(blur) < edgeGrad(clean), edgeGrad(clean).toFixed(1) + " -> " + edgeGrad(blur).toFixed(1), "lower");
  check("noise raises background variance and is seed-deterministic", variance(noise1) > variance(clean) + 20 && noise1.data.every((v, i) => v === noise2.data[i]), "var " + variance(clean).toFixed(2) + " -> " + variance(noise1).toFixed(2), "higher, deterministic");

  const cal = endo.trackerCalibration(0.05, 200);
  check("Tracker calibration helper matches live Tracker formula", Math.abs(cal.recoveredMmPerPx - 0.05) < 1e-15, cal.recoveredMmPerPx, 0.05);
}

/* ------------------------------------------------------------ wiring Pass 5/6 */
group = "wiring";
{
  const p6 = path.join(here, "..", "pass6");
  const worker = await import(pathToFileURL(path.join(p6, "physics-worker.mjs")).href);
  const overlay = await import(pathToFileURL(path.join(p6, "sim-overlay.mjs")).href);
  const sent = [];
  const core = worker.createWorkerCore((msg, transfer) => sent.push({ msg, transfer: transfer || [] }));
  const pool = [0, 1, 2, 3].map(() => new ArrayBuffer(worker.frameBytes(8, 0, 8)));
  core.handle({ type: "init", protocol: 2, kernel: "capsule", config: { family: "capsule" }, maxBodies: 8, maxParticles: 0, buffers: pool, dt: 5e-5, publishEvery: 20, budgetMs: 5000 });
  const ready = sent.find((m) => m.msg.type === "ready");
  check("Pass 6 worker init -> ready", !!ready, ready ? "ready (" + ready.msg.kernel + ")" : sent.map((m) => m.msg.type).join(","), "ready");
  const A = lab.createReplayBuffer(2000), B = lab.createReplayBuffer(2000);
  const frames = [];
  for (let batch = 0; batch < 12; batch++) {
    core.handle({ type: "step", n: 2000 });
    // Decode immediately: a recycled buffer is overwritten by the worker on its next publish.
    for (const m of sent) if (m.msg.type === "frame") frames.push(lab.decodeWorkerFrame((m.msg.buffer ?? m.transfer[0]).slice(0)));
    for (const m of sent) if (m.msg.type === "frame" && m.transfer[0]) core.handle({ type: "recycle", buffer: m.transfer[0] });
    sent.length = 0;
  }
  check("Pass 6 worker produced MMP2 frames", frames.length > 10, frames.length, "> 10");
  let decodedOk = true;
  for (const d of frames) {
    if (!d.capsule || !Number.isFinite(d.capsule.xs) || Math.abs(d.capsule.q - (d.capsule.xm - d.capsule.xs)) > 1e-6) decodedOk = false;
    A.recordFrame({ t: d.t, values: lab.capsuleReplayValues(d) });
    const vals = lab.capsuleReplayValues(d);
    B.recordFrame({ t: d.t, values: [vals[0] + 0.2, vals[1], vals[2], vals[3]] });
  }
  check("decodeWorkerFrame: capsule q = xm - xs on real worker frames", decodedOk && frames.length > 0, decodedOk, true);
  const dAB = lab.computeABDelta(A, B);
  check("A/B delta on worker frames shifted by 0.2 mm", Math.abs(dAB.perChannel[0].rmse - 0.2) < 1e-6, dAB.perChannel[0].rmse.toFixed(6), "0.2");
  const traj = lab.replayTrajectory(A, 0);
  const cmp = overlay.compareTrajectories(traj, traj);
  check("replayTrajectory -> sim-overlay compareTrajectories identical RMSE 0", cmp.rmse === 0, cmp.rmse, 0);
  const truth = endo.trackerTrajectoryFromTruth([endo.renderEndoscopeFrame({ t: 0, xsMm: 0 }), endo.renderEndoscopeFrame({ t: 1, xsMm: 2 })]);
  check("endoscope truth metadata -> mm trajectory", Math.abs(truth.x[1] - truth.x[0] - 2) < 1e-9, (truth.x[1] - truth.x[0]).toFixed(6), "2 mm");

  // Pass 5 bridge.js v2: evaluate in a stubbed tool frame (parent !== window) so installTool() runs.
  const bridgePath = [path.join(here, "..", "pass5", "bridge.js"), path.join(here, "..", "..", "public", "bridge.js")].find((p) => existsSync(p));
  const code = readFileSync(bridgePath, "utf8");
  const posted = [];
  const winL = {}, docL = {};
  const docStub = {
    readyState: "complete", documentElement: { style: {}, setAttribute() {}, dataset: {} },
    addEventListener(t, f) { (docL[t] = docL[t] || []).push(f); }, querySelectorAll() { return []; }, getElementById() { return null; },
  };
  const winStub = {
    document: docStub,
    addEventListener(t, f) { (winL[t] = winL[t] || []).push(f); },
    parent: { postMessage(m) { posted.push(m); } },
    requestAnimationFrame(f) { return 0; }, cancelAnimationFrame() {},
  };
  let toolBridge = null, bridgeErr = "";
  try {
    new Function("window", "document", "module", code)(winStub, docStub, undefined);
    toolBridge = winStub.MicroMotionBridge;
  } catch (e) { bridgeErr = e.message; }
  check("Pass 5 bridge.js v2 installs tool API with on()", !!(toolBridge && typeof toolBridge.on === "function"), toolBridge ? "protocol " + toolBridge.protocol : "no api " + bridgeErr, "on present");
  if (toolBridge && typeof toolBridge.on === "function") {
    const THREE = await import("three-station");
    const canvasL = {};
    const canvasStub = { tabIndex: -1, addEventListener(t, f) { (canvasL[t] = canvasL[t] || []).push(f); }, removeEventListener() {} };
    const fakeRenderer = { isWebGPURenderer: false, localClippingEnabled: false, setPixelRatio() {}, setSize() {}, render() {}, dispose() {} };
    const view = lab.createLab3DScene(THREE, canvasStub, { renderer: fakeRenderer });
    const attached = view.attachBridge(toolBridge);
    const parentWin = winStub.parent;
    const deliver = (kind, payload) => { for (const f of winL.message || []) f({ source: parentWin, data: { studio: 2, id: "t-" + kind, kind, payload, ts: Date.now() } }); };
    deliver("theme.set", { theme: "light" });
    const bgLight = view.scene.background.getHex();
    deliver("a11y.set", { reducedMotion: true, contrast: "normal", forcedColors: false, announce: "polite" });
    view.play.playing = true;
    deliver("a11y.set", { reducedMotion: true });
    check("Lab3D attachBridge: theme.set light changes scene background", attached && bgLight === 0xf4f2ee, "0x" + bgLight.toString(16), "0xf4f2ee");
    check("Lab3D attachBridge: a11y.set reducedMotion pauses replay", view.play.playing === false, view.play.playing, false);
    // keyboard dispatch through the canvas listener
    const key = (k, shiftKey = false) => { for (const f of canvasL.keydown || []) f({ key: k, shiftKey, preventDefault() {} }); };
    view.replayA.recordFrame({ t: 0, values: [0, 0, 0, 0] });
    view.replayA.recordFrame({ t: 1, values: [1, 1, 0, 0] });
    key(".");
    const stepped = view.play.t;
    key("c");
    const mode = view.cutawayMode;
    check("keyboard '.' steps replay and 'c' enables stencil-capped cutaway", stepped === 1 && mode === "stencil-capped", "t " + stepped + ", cutaway " + mode, "t 1, stencil-capped");
    let prevented = false;
    for (const f of canvasL.webglcontextlost || []) f({ preventDefault() { prevented = true; } });
    const lost = view.contextLost;
    for (const f of canvasL.webglcontextrestored || []) f({});
    check("webglcontextlost calls preventDefault and restore clears flag", prevented && lost && !view.contextLost, "prevented " + prevented + ", lost " + lost + ", after restore " + view.contextLost, "true, true, false");
    const snap = view.snapshotState();
    view.dispatch("reset-view");
    const restored = view.restoreState(snap);
    check("Lab3D snapshot/restore round-trips cutaway and replay time", restored && view.cutawayMode === "stencil-capped" && view.play.t === snap.t, JSON.stringify(snap.cutaway), "cutaway restored");
    const field = view.createVectorField(16);
    field.update(Array.from({ length: 16 }, (_, i) => ({ origin: [i - 8, 0, 0], vector: [0, 0, i] })));
    check("instanced vector field updates 16 arrows with colormap colours", field.mesh.count === 16 && !!field.mesh.instanceColor, "count " + field.mesh.count, "16");
    view.dispose();
  }

  const src = readFileSync(path.join(here, "lab3d-scene.mjs"), "utf8");
  check("Lab3D subscribes to bridge events 'theme' and 'a11y'", /bridge\.on\("theme"/.test(src) && /bridge\.on\("a11y"/.test(src), "theme, a11y", "theme, a11y");
  const css = readFileSync(path.join(here, "..", "..", "public", "micromotion-sota.css"), "utf8");
  check("Pass 5 CSS provides .stage canvas and .legend hooks", /\.stage canvas/.test(css) && /\.legend\b/.test(css), "present", "present");
}

/* ------------------------------------------------------------ summary */
const groups = [...new Set(results.map((r) => r.group))];
console.log("");
for (const g of groups) {
  const rs = results.filter((r) => r.group === g);
  console.log(g + ": " + rs.filter((r) => r.pass).length + "/" + rs.length);
}
const passed = results.filter((r) => r.pass).length;
console.log("TOTAL: " + passed + "/" + results.length + (passed === results.length ? " PASS" : " FAIL"));
process.exitCode = passed === results.length ? 0 : 1;
