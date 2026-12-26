import {schematic} from './schematic.mjs'
import {sampleColormap} from '../pass7/colormaps.mjs'
import {samplesFor} from './trace.mjs'
/**
 * workbench-v2.mjs — Pass 11 additions to the Pass 10 Prototype Workbench.
 * Adds three live views without touching Pass 10 behaviour:
 *   Live 3D Lab        Pass 7 lab3d-scene.mjs + colormaps.mjs + endoscope-bridge.mjs, fed by Pass 6 capsule-nonsmooth
 *   Pneumatic Sequencer actuator.mjs
 *   Bench Logger        logger.mjs -> sim-overlay.mjs via the Pass 10 overlay view
 */
import * as THREE from "three-station";
import { createLab3DScene } from "../pass7/lab3d-scene.mjs";
import { COLORMAP_NAMES, legendTicks } from "../pass7/colormaps.mjs";
import { renderEndoscopeFrame, applyFault, detectMarker, cloneFrame } from "../pass7/endoscope-bridge.mjs";
import { simulateCapsule } from "../pass6/capsule-nonsmooth.mjs";
import { generateSchedule, scheduleToCSV, scheduleToJSON, chamberPressuresAt, fromKPa } from "./actuator.mjs";
import { createBenchLogger, createSimulatedBenchStream } from "./logger.mjs";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const cssVar = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const theme = () => (document.documentElement.dataset.theme === "light" ? "light" : "dark");

function prep(cv) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = cv.clientWidth || 600, h = cv.clientHeight || 260;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const ctx = cv.getContext("2d", { willReadFrequently: true });
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = cssVar("--stage-bg"); ctx.fillRect(0, 0, w, h);
  return { ctx, w, h };
}
function download(name, text, type) {
  const blob = new Blob([text], { type });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const visible = (id) => { const el = document.getElementById(id); return el && !el.hidden; };

/* ================================================================ Live 3D Lab */
const lab = { view: null, ready: false, failed: null, cmap: "viridis", field: null, fault: "none", faultState: {}, samples: null, frames: 0, endo: null, renders: 0 };
const L3_DURATION = 6;

function capsuleAt(t) {
  const s = lab.samples;
  if (t <= s[0].t) return s[0];
  if (t >= s[s.length - 1].t) return s[s.length - 1];
  const dt = s[1].t - s[0].t;
  const i = Math.min(s.length - 2, Math.floor((t - s[0].t) / dt));
  const a = (t - s[i].t) / dt;
  const mix = (k) => s[i][k] + a * (s[i + 1][k] - s[i][k]);
  return { t, xs: mix("xs"), xm: mix("xm"), q: mix("q"), vs: mix("vs"), Fint: mix("Fint") };
}

function initLab3D() {
  if(!lab.loading)lab.loading=load3D()
  return lab.loading
}
async function load3D() {
  if (lab.ready || lab.failed) return;
  try {
    const canvas = $("#l3-canvas");
    const context=canvas.getContext("webgl2",{antialias:true,stencil:true,preserveDrawingBuffer:true})

    const renderer=context?new THREE.WebGLRenderer({canvas,context,antialias:true,stencil:true,preserveDrawingBuffer:true}):schematic(canvas,lab,capsuleAt,sampleColormap);
    const view = createLab3DScene(THREE, canvas, { renderer, theme: theme(), colormap: lab.cmap, reducedMotion });
    lab.view = view;
    lab.stencil = !!context?.getContextAttributes()?.stencil
    lab.schematic=!context
    if(window.MicroMotionBridge)view.attachBridge(window.MicroMotionBridge)
    // Replay: Pass 6 nonsmooth capsule at 20 Hz, 250 Hz samples, positions in mm.
    const sim = await new Promise((resolve,reject)=>{
      const thread=new Worker(new URL('./experiment-worker.mjs',import.meta.url),{type:'module'})
      thread.onerror=()=>{thread.terminate();reject(Error("Replay worker failed"))}
      thread.onmessage=({data})=>{
        thread.terminate()
        if(data.error)return reject(Error(data.error))
        const a=new Float64Array(data.buffer),out=[]
        for(let j=0;j<a.length;j+=6)out.push({t:a[j],xs:a[j+1],xm:a[j+2],q:a[j+3],vs:a[j+4],Fint:a[j+5]})
        resolve(out)
      }
      thread.postMessage({type:"trace",duration:L3_DURATION})
    }).catch(()=>simulateCapsule({f:20},L3_DURATION,250).samples);
    lab.samples = sim;
    const x0 = sim[0].xs;
    for (const s of sim) view.replayA.recordFrame({ t: s.t, values: [(s.xs - x0) * 1000 - 25, (s.xm - x0) * 1000 - 25, s.q * 1000, s.vs * 1000] });
    lab.frames = view.replayA.count;
    lab.field = view.createVectorField(7 * 12, { name: "lumen-flow-field", lengthMm: 5 });
    view.setCutaway($("#l3-cut-on").checked, Number($("#l3-cut").value));
    view.scrubTo(Number($("#l3-time").value)*L3_DURATION/1000);
    lab.ready = true;
    $("#l3-status").textContent = lab.schematic?"2D schematic · WebGL 2 unavailable":"Three.js r" + THREE.REVISION + " · stencil " + (lab.stencil ? "on" : "off") + " · " + view.cutawayMode;
    $("#l3-status").className = "tag ok";
    updateField();
    updateLegend();
    resizeLab();
    labLoop(performance.now());
  } catch (e) {
    lab.failed = e;
    $("#l3-status").textContent = "3D unavailable: " + e.message;
    $("#l3-status").className = "tag warn";
  }
}

function resizeLab() {
  if (!lab.ready) return;
  const c = $("#l3-canvas");
  lab.view.resize(c.clientWidth || 600, c.clientHeight || 400, window.devicePixelRatio || 1);
}

/** Illustrative lumen vector field: arrows around the wall whose magnitude follows local capsule proximity and internal force. */
function updateField() {
  if (!lab.ready) return;
  const t = lab.view.play.t;
  const st = capsuleAt(t);
  const cx = lab.view.capsule.position.x;
  const vecs = [];
  for (let i = 0; i < 12; i++) {
    const x = -55 + i * 10;
    for (let j = 0; j < 7; j++) {
      const a = -Math.PI * 0.05 + (j / 6) * Math.PI * 1.1; // lower half + sides, visible through the cutaway
      const r = 9.2;
      const d = Math.abs(x - cx);
      const mag = (0.4 + Math.abs(st.Fint) * 12) * Math.exp(-(d * d) / (2 * 14 * 14)) + 0.15;
      vecs.push({ origin: [x, -r * Math.sin(a) - 0.5, r * Math.cos(a) * 0.0 + (j - 3) * 2.6], vector: [mag * Math.sign(st.vs || 1), 0, 0] });
    }
  }
  lab.field.update(vecs, { colormap: lab.cmap, min: 0 });
}

function updateLegend() {
  const lg = legendTicks(lab.cmap, 0, 1.5, { unit: "rel." });
  $("#l3-legend").style.background = lg.cssGradient;
  $("#l3-leg-name").textContent = lab.cmap + " · arrow magnitude";
  const ticks = lg.ticks || [];
  $("#l3-leg-min").textContent = ticks.length ? ticks[0].label : "0";
  $("#l3-leg-max").textContent = ticks.length ? ticks[ticks.length - 1].label : "1.5";
}

function renderEndoscope() {
  const cv = $("#l3-endo");
  const t = lab.view ? lab.view.play.t : 0;
  const st = capsuleAt(t);
  const xsMm = (st.xs - lab.samples[0].xs) * 1000;
  const clean = renderEndoscopeFrame({ width: 320, height: 240, xsMm, originMm: 19, t, mmPerPx: 0.16 }); // fixed camera; 0.16 mm/px keeps the full ~38 mm travel inside the 320 px frame
  let frame = clean;
  if (lab.fault !== "none") {
    const f = lab.fault === "occlusion" ? { type: "occlusion", kind: "bubble" } : { type: lab.fault };
    if (lab.fault === "freeze" && !lab.faultState.lastGood) lab.faultState.lastGood = lab.lastEndoClean ? cloneFrame(lab.lastEndoClean) : null;
    frame = applyFault(clean, f, lab.faultState);
  }
  const ctx = cv.getContext("2d", { willReadFrequently: true });
  const img = ctx.createImageData(frame.width, frame.height);
  img.data.set(frame.data);
  ctx.putImageData(img, 0, 0);
  if (lab.fault !== "freeze") lab.lastEndoClean = cloneFrame(clean);
  const det = detectMarker(frame);
  lab.endo = { t, fault: lab.fault, detected: !!(det && det.found !== false && Number.isFinite(det.x ?? det.cx)), truthX: clean.meta.x };
  const xObserved=lab.endo.detected?(det.x-160)*.16+19:null
  $("#l3-endo-meta").textContent=t.toFixed(2)+" s · model "+xsMm.toFixed(2)+" mm · camera "+(xObserved===null?"missing":xObserved.toFixed(2)+" mm · error "+(xObserved-xsMm).toFixed(2)+" mm");
  const tag = $("#l3-fault-tag");
  tag.textContent = lab.fault === "none" ? "no fault" : lab.fault === "occlusion" ? "bubble occlusion" : lab.fault;
  tag.className = "tag " + (lab.fault === "none" ? "ok" : "warn");
}

function updateLabReadouts() {
  if (!lab.ready) return;
  const v = lab.view;
  const t = v.play.t;
  $("#l3-time").value = String(Math.round(((t - v.replayA.tStart) / (v.replayA.tEnd - v.replayA.tStart || 1)) * 1000));
  $("#l3-time-out").textContent = t.toFixed(2) + " s";
  const cut = v.snapshotState().cutaway;
  $("#l3-cut-out").textContent = cut.enabled ? cut.offset.toFixed(2) + " mm" : "off";
  const st = capsuleAt(t);
  $("#l3-metrics").innerHTML =
    '<div class="metric"><span class="row">Replay frames</span><strong id="l3-frames">' + lab.frames + "</strong></div>" +
    '<div class="metric"><span class="row">Cutaway mode</span><strong id="l3-mode">' + esc(lab.schematic?"2D section":v.cutawayMode) + "</strong></div>" +
    '<div class="metric"><span class="row">Shell xₛ</span><strong>' + ((st.xs - lab.samples[0].xs) * 1000).toFixed(3) + " mm</strong></div>" +
    '<div class="metric"><span class="row">Relative q</span><strong>' + (st.q * 1000).toFixed(3) + " mm</strong></div>" +
    '<div class="metric"><span class="row">Colormap</span><strong id="l3-cmap">' + esc(lab.cmap) + "</strong></div>";
}

let lastEndo = -1;
function labLoop(now) {
  if (!lab.ready) return;
  if (visible("view-lab3d")) {
    lab.view.setTheme(theme());
    lab.view.render(now);
    lab.renders++;
    updateField();
    if (Math.abs(lab.view.play.t - lastEndo) > 1e-6 || lab.endoDirty) { renderEndoscope(); updateLabReadouts(); lastEndo = lab.view.play.t; lab.endoDirty = false; }
    const playing = lab.view.play.playing;
    $("#l3-play").textContent = playing ? "Pause replay" : "Play replay";
    $("#l3-play").setAttribute("aria-pressed", String(playing));
  }
  requestAnimationFrame(labLoop);
}

// pointer orbit / zoom
(() => {
  const c = $("#l3-canvas");
  let drag = null;
  c.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY }; c.setPointerCapture(e.pointerId); });
  c.addEventListener("pointermove", (e) => {
    if (!drag || !lab.ready) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    const steps = (d, action, opp) => { const n = Math.round(Math.abs(d) / 12); for (let i = 0; i < n; i++) lab.view.dispatch(d > 0 ? action : opp); return n * 12 * Math.sign(d); };
    const ux = steps(dx, "orbit-right", "orbit-left");
    const uy = steps(dy, "orbit-down", "orbit-up");
    if (ux) drag.x += ux;
    if (uy) drag.y += uy;
  });
  const end = () => { drag = null; };
  c.addEventListener("pointerup", end); c.addEventListener("pointercancel", end);
  c.addEventListener("wheel", (e) => { if (!lab.ready) return; e.preventDefault(); lab.view.dispatch(e.deltaY > 0 ? "zoom-out" : "zoom-in"); }, { passive: false });
})();

$("#l3-cut").addEventListener("input", (e) => { if (!lab.ready) return; lab.view.setCutaway($("#l3-cut-on").checked, Number(e.target.value)); updateLabReadouts(); });
$("#l3-cut-on").addEventListener("change", (e) => { if (!lab.ready) return; lab.view.setCutaway(e.target.checked, Number($("#l3-cut").value)); updateLabReadouts(); });
$("#l3-time").addEventListener("input", (e) => {
  if (!lab.ready) return;
  const v = lab.view; v.play.playing = false;
  const f = Number(e.target.value) / 1000;
  v.scrubTo(v.replayA.tStart + f * (v.replayA.tEnd - v.replayA.tStart));
  updateLabReadouts();
});
$("#l3-play").addEventListener("click", () => { initLab3D().then(()=>{if(lab.ready)lab.view.dispatch("play-pause")}); });
$("#l3-reset").addEventListener("click", () => { if (lab.ready) lab.view.resetView(); });
$$("[data-cmap]").forEach((b) => b.addEventListener("click", () => {
  lab.cmap = b.dataset.cmap;
  $$("[data-cmap]").forEach((o) => o.setAttribute("aria-pressed", String(o === b)));
  updateField(); updateLegend(); updateLabReadouts();
}));
$$("[data-fault]").forEach((b) => b.addEventListener("click", () => {
  lab.fault = b.dataset.fault;
  lab.faultState = {};
  lab.endoDirty = true;
  $$("[data-fault]").forEach((o) => o.setAttribute("aria-pressed", String(o === b)));
  if (lab.ready && visible("view-lab3d")) { renderEndoscope(); }
}));

/* ================================================================ Pneumatic Sequencer */
const act = { unit: "kPa", sched: null, t: 0, playing: !reducedMotion, last: null, exports: {} };
function actInput() {
  const lagOn = $("#ac-lag-on").checked;
  return {
    chambers: Number($("#ac-n").value),
    peakPressure: Number($("#ac-peak").value),
    pressureUnit: "kPa",
    safetyCapKPa: Number($("#ac-cap").value),
    waveSpeedMmS: Number($("#ac-speed").value),
    phaseLag: lagOn ? Number($("#ac-lag").value) : null,
    dutyCycle: Number($("#ac-duty").value),
    cyclePeriodS: Number($("#ac-period").value),
    durationS: 12, sampleRateHz: 100,
  };
}
const pDisp = (kpa, d = 1) => fromKPa(kpa, act.unit).toFixed(d) + " " + act.unit;
function recomputeActuator() {
  act.sched = generateSchedule(actInput());
  const c = act.sched.config;
  $("#ac-n-out").textContent = c.chambers;
  $("#ac-peak-out").textContent = pDisp(c.peakRequestedKPa);
  $("#ac-cap-out").textContent = pDisp(c.safetyCapKPa);
  $("#ac-speed-out").textContent = $("#ac-lag-on").checked ? "(override)" : Number($("#ac-speed").value).toFixed(1) + " mm/s";
  $("#ac-lag-out").textContent = $("#ac-lag-on").checked ? Number($("#ac-lag").value).toFixed(2) : "off";
  $("#ac-duty-out").textContent = c.dutyCycle.toFixed(2);
  $("#ac-period-out").textContent = c.cyclePeriodS.toFixed(2) + " s";
  const alarm = $("#ac-alarm");
  const ow = c.warnings.filter((w) => w.code === "over-pressure" || w.code === "cap-limited");
  alarm.hidden = ow.length === 0;
  alarm.textContent = ow.map((w) => w.message).join(" ");
  alarm.dataset.clamped = String(c.clamped);
  $("#ac-metrics").innerHTML =
    '<div class="metric"><span class="row">Effective peak</span><strong id="ac-eff">' + esc(pDisp(c.peakEffectiveKPa)) + "</strong></div>" +
    '<div class="metric"><span class="row">Max output in schedule</span><strong id="ac-max">' + esc(pDisp(act.sched.maxOutputKPa, 2)) + "</strong></div>" +
    '<div class="metric"><span class="row">Inter-chamber delay</span><strong id="ac-delay">' + (c.interChamberDelayS * 1000).toFixed(0) + " ms</strong></div>" +
    '<div class="metric"><span class="row">Phase lag</span><strong>' + c.phaseLagCycles.toFixed(3) + " cycles</strong></div>" +
    '<div class="metric"><span class="row">Wave speed</span><strong id="ac-v">' + (Number.isFinite(c.waveSpeedMmS) ? c.waveSpeedMmS.toFixed(2) + " mm/s" : "∞ (synchronous)") + "</strong></div>" +
    '<div class="metric"><span class="row">Interlock</span><strong id="ac-interlock">' + (c.clamped ? "CLAMPED" : "within cap") + "</strong></div>";
  const ev = act.sched.events.filter((e) => e.event === "inflate_start").slice(0, 12);
  $("#ac-events").innerHTML = "<thead><tr><th>t (s)</th><th>chamber</th><th>event</th></tr></thead><tbody>" +
    ev.map((e) => "<tr><td>" + e.t.toFixed(3) + "</td><td>" + (e.chamber + 1) + "</td><td>" + e.event + "</td></tr>").join("") + "</tbody>";
  drawActuator();
}
const SERIES = ["--trace", "--series-2", "--series-3", "--accent", "--trace", "--series-2", "--series-3", "--accent"];
function seriesColor(i) { const v = cssVar(SERIES[i % SERIES.length]); return v || cssVar("--accent"); }
function drawActuator() {
  if (!act.sched || !visible("view-actuator")) return;
  const s = act.sched, c = s.config;
  const cv = $("#ac-wave");
  {
    const { ctx, w, h } = prep(cv);
    const m = { l: 52, r: 12, t: 12, b: 34 };
    const ymax = Math.max(c.safetyCapKPa * 1.15, c.peakRequestedKPa * 1.05, 1);
    const X = (t) => m.l + (t / c.durationS) * (w - m.l - m.r);
    const Y = (p) => h - m.b - (fromKPa(p, act.unit) / fromKPa(ymax, act.unit)) * (h - m.t - m.b);
    ctx.strokeStyle = cssVar("--border"); ctx.fillStyle = cssVar("--text-2"); ctx.font = "11px " + (cssVar("--font-mono") || "monospace");
    ctx.lineWidth = 1;
    for (let k = 0; k <= 4; k++) {
      const p = (ymax * k) / 4; const y = Y(p);
      ctx.beginPath(); ctx.moveTo(m.l, y); ctx.lineTo(w - m.r, y); ctx.stroke();
      ctx.textAlign = "right"; ctx.fillText(fromKPa(p, act.unit).toFixed(0), m.l - 6, y + 4);
    }
    for (let k = 0; k <= 6; k++) { const t = (c.durationS * k) / 6; ctx.textAlign = "center"; ctx.fillText(t.toFixed(0), X(t), h - m.b + 16); }
    ctx.textAlign = "left"; ctx.fillText(act.unit, 6, m.t + 4); ctx.textAlign = "center"; ctx.fillText("time (s)", (m.l + w - m.r) / 2, h - 4);
    // safety cap line
    ctx.save(); ctx.strokeStyle = cssVar("--fault"); ctx.setLineDash([6, 4]); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(m.l, Y(c.safetyCapKPa)); ctx.lineTo(w - m.r, Y(c.safetyCapKPa)); ctx.stroke();
    ctx.fillStyle = cssVar("--fault"); ctx.textAlign = "right"; ctx.fillText("safety cap " + pDisp(c.safetyCapKPa), w - m.r - 4, Y(c.safetyCapKPa) - 4);
    if (c.clamped) { // requested peak, ghosted above the cap
      ctx.strokeStyle = cssVar("--warn"); ctx.beginPath(); ctx.moveTo(m.l, Y(c.peakRequestedKPa)); ctx.lineTo(w - m.r, Y(c.peakRequestedKPa)); ctx.stroke();
      ctx.fillStyle = cssVar("--warn"); ctx.fillText("requested " + pDisp(c.peakRequestedKPa), w - m.r - 4, Y(c.peakRequestedKPa) - 4);
    }
    ctx.restore();
    for (let i = 0; i < c.chambers; i++) {
      ctx.setLineDash(i % 8 >= 4 ? [5,3] : []); ctx.strokeStyle = seriesColor(i); ctx.lineWidth = 1.8; ctx.beginPath();
      for (let k = 0; k < s.n; k++) { const x = X(s.t[k]), y = Y(s.chambers[i][k]); if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.stroke();
    }
    ctx.setLineDash([]);
    // time cursor
    ctx.strokeStyle = cssVar("--text"); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X(act.t), m.t); ctx.lineTo(X(act.t), h - m.b); ctx.stroke();
    ctx.font = "11px sans-serif";
    for (let i = 0; i < c.chambers; i++) { ctx.fillStyle = seriesColor(i); ctx.fillText("C" + (i + 1), m.l + 8 + i * 24, m.t + 10); }
  }
  const bc = $("#ac-bars");
  {
    const { ctx, w, h } = prep(bc);
    const p = chamberPressuresAt(c, act.t);
    const n = c.chambers, gap = 10, bw = (w - gap * (n + 1)) / n;
    const top = 18, bot = h - 22;
    for (let i = 0; i < n; i++) {
      const x = gap + i * (bw + gap);
      ctx.fillStyle = cssVar("--sunken"); ctx.fillRect(x, top, bw, bot - top);
      const frac = p[i] / Math.max(c.safetyCapKPa, 1e-9);
      const bh = (bot - top) * Math.min(1, frac);
      ctx.fillStyle = seriesColor(i); ctx.fillRect(x, bot - bh, bw, bh);
      ctx.fillStyle = cssVar("--text-2"); ctx.font = "11px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("C" + (i + 1), x + bw / 2, h - 6);
      ctx.fillStyle = cssVar("--text"); ctx.fillText(fromKPa(p[i], act.unit).toFixed(1), x + bw / 2, Math.max(12, bot - bh - 4));
    }
  }
}
function actLoop(now) {
  if (visible("view-actuator") && act.sched) {
    if (act.playing && act.last !== null) { act.t = (act.t + (now - act.last) / 1000) % act.sched.config.durationS; }
    act.last = now;
    drawActuator();
  } else act.last = null;
  requestAnimationFrame(actLoop);
}
["#ac-n", "#ac-peak", "#ac-cap", "#ac-speed", "#ac-lag", "#ac-duty", "#ac-period"].forEach((s) => $(s).addEventListener("input", recomputeActuator));
$("#ac-lag-on").addEventListener("change", recomputeActuator);
$$("[data-punit]").forEach((b) => b.addEventListener("click", () => {
  act.unit = b.dataset.punit;
  $$("[data-punit]").forEach((o) => o.setAttribute("aria-pressed", String(o === b)));
  recomputeActuator();
}));
$("#ac-play").addEventListener("click", () => {
  act.playing = !act.playing;
  $("#ac-play").textContent = act.playing ? "Pause animation" : "Play animation";
  $("#ac-play").setAttribute("aria-pressed", String(act.playing));
});
if (reducedMotion) { $("#ac-play").textContent = "Play animation"; $("#ac-play").setAttribute("aria-pressed", "false"); }
$("#ac-json").addEventListener("click", () => { const txt = scheduleToJSON(act.sched); act.exports.json = txt; download("pneumatic_schedule.json", txt, "application/json"); $("#ac-export-status").textContent = "JSON schedule exported (" + act.sched.n + " samples, " + txt.length + " bytes)."; });
$("#ac-csv").addEventListener("click", () => { const txt = scheduleToCSV(act.sched, { unit: act.unit }); act.exports.csv = txt; download("pneumatic_schedule.csv", txt, "text/csv"); $("#ac-export-status").textContent = "CSV schedule exported (" + act.sched.n + " rows, POSIX decimals, " + act.unit + ")."; });

/* ================================================================ Bench Logger */
const LOG_CAP = 1200;
const logger = createBenchLogger({ capacity: LOG_CAP, maxBatchPerPush: 250 });
const lg = { rows: null, cursor: 0, running: false, timer: 0, source: "simulated bench stream", handoff: null, port: null };
function ensureRows() {
  if (lg.rows) return;
  const sim = samplesFor({f:20},250);
  // Repeat the 5 s capsule run with a continuing displacement offset so the stream is long.
  const rows = [];
  for (let rep = 0; rep < 12; rep++) {
    const r = createSimulatedBenchStream(sim, { durationS: 5, seed: 8388 + rep });
    const off = rep === 0 ? 0 : rows[rows.length - 1].disp_mm - r[0].disp_mm;
    const tOff = rep * 5000;
    for (const s of r) { if (rep > 0 && s.t_ms === 0) continue; rows.push({ ...s, t_ms: s.t_ms + tOff, disp_mm: s.disp_mm + off }); }
  }
  lg.rows = rows;
}
function logTick() {
  ensureRows();
  if (lg.cursor >= lg.rows.length){setRunning(false);lg.cursor=0;$("#lg-status").textContent="One minute recorded. Clear the log to start a new run.";return}
  const batch = lg.rows.slice(lg.cursor, lg.cursor + 5);
  lg.cursor += batch.length;
  logger.pushAll(batch);
  drawLogger();
}
function setRunning(on) {
  lg.running = on;
  clearInterval(lg.timer);
  if (on) lg.timer = setInterval(logTick, 50);
  $("#lg-run").textContent = on ? "Stop simulated stream" : "Start simulated stream";
  $("#lg-run").setAttribute("aria-pressed", String(on));
}
const CH = [
  ["pressure_kpa", "pressure (kPa)", "--series-2"],
  ["disp_mm", "displacement (mm)", "--accent"],
  ["imu_g", "IMU (g)", "--series-3"],
  ["current_ma", "coil current (mA)", "--trace"],
];
function drawLogger() {
  if (!visible("view-logger")) return;
  const a = logger.toArrays();
  const n = logger.count;
  const cv = $("#lg-scope");
  const { ctx, w, h } = prep(cv);
  const lanes = CH.length, lh = h / lanes;
  const tEnd = n ? a.t_ms[n - 1] : 0;
  const windowMs = 6000;
  const tStart = tEnd - windowMs;
  for (let L = 0; L < lanes; L++) {
    const [key, label, col] = CH[L];
    const y0 = L * lh;
    ctx.strokeStyle = cssVar("--border"); ctx.strokeRect(44, y0 + 6, w - 52, lh - 12);
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < n; i++) if (a.t_ms[i] >= tStart) { lo = Math.min(lo, a[key][i]); hi = Math.max(hi, a[key][i]); }
    if (!Number.isFinite(lo)) { lo = 0; hi = 1; }
    const pad = (hi - lo) * 0.1 || 1;
    lo -= pad; hi += pad;
    const X = (t) => 44 + ((t - tStart) / windowMs) * (w - 52);
    const Y = (v) => y0 + lh - 6 - ((v - lo) / (hi - lo)) * (lh - 12);
    ctx.strokeStyle = cssVar(col) || cssVar("--accent"); ctx.lineWidth = 1.5; ctx.beginPath();
    let started = false;
    for (let i = 0; i < n; i++) {
      if (a.t_ms[i] < tStart) continue;
      const x = X(a.t_ms[i]), y = Y(a[key][i]);
      if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.fillStyle = cssVar("--text-2"); ctx.font = "11px sans-serif"; ctx.textAlign = "left";
    ctx.fillText(label, 48, y0 + 18);
    ctx.textAlign = "right"; ctx.font = "10px monospace";
    ctx.fillText(hi.toFixed(1), 42, y0 + 14); ctx.fillText(lo.toFixed(1), 42, y0 + lh - 8);
    for (const mk of logger.markers) {
      if (mk.t_ms < tStart || mk.t_ms > tEnd) continue;
      ctx.save(); ctx.strokeStyle = cssVar("--fault"); ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(X(mk.t_ms), y0 + 6); ctx.lineTo(X(mk.t_ms), y0 + lh - 6); ctx.stroke(); ctx.restore();
      if (L === 0) { ctx.fillStyle = cssVar("--fault"); ctx.textAlign = "left"; ctx.font = "10px sans-serif"; ctx.fillText(mk.label, X(mk.t_ms) + 3, y0 + 30); }
    }
  }
  const st = logger.rollingStats(1000);
  const rs = logger.stats;
  $("#lg-stats").innerHTML =
    '<div class="metric"><span class="row">Stored / capacity</span><strong id="lg-count">' + rs.stored + " / " + rs.capacity + "</strong></div>" +
    '<div class="metric"><span class="row">Total ingested</span><strong>' + rs.total + "</strong></div>" +
    '<div class="metric"><span class="row">Dropped (oldest, ring wrap)</span><strong id="lg-dropped">' + rs.droppedOldest + "</strong></div>" +
    '<div class="metric"><span class="row">Rejected (bad / out of order)</span><strong>' + rs.rejected + "</strong></div>" +
    CH.map(([k, label]) => '<div class="metric"><span class="row">' + esc(label) + ' · RMS / peak (1 s)</span><strong>' + (st[k] ? st[k].rms.toFixed(3) + " / " + st[k].peak.toFixed(3) : "–") + "</strong></div>").join("");
  $("#lg-markers").innerHTML = logger.markers.map((m) => "<li>#" + m.id + " " + esc(m.label) + " @ " + (m.t_ms / 1000).toFixed(2) + " s</li>").join("");
  const last = logger.latest();
  $("#lg-table").innerHTML = "<thead><tr><th>t_ms</th><th>pressure_kpa</th><th>disp_mm</th><th>imu_g</th><th>current_ma</th></tr></thead><tbody>" +
    (last ? "<tr><td>" + last.t_ms.toFixed(0) + "</td><td>" + last.pressure_kpa.toFixed(3) + "</td><td>" + last.disp_mm.toFixed(3) + "</td><td>" + last.imu_g.toFixed(4) + "</td><td>" + last.current_ma.toFixed(2) + "</td></tr>" : "") + "</tbody>";
}
$("#lg-run").addEventListener("click", () => { if(lg.source!=="simulated bench stream"){logger.clear();lg.cursor=0} lg.source = "simulated bench stream"; $("#lg-source").textContent = lg.source; setRunning(!lg.running); });
$("#lg-clear").addEventListener("click", () => { logger.clear(); lg.cursor=0; lg.handoff = null; $("#lg-handoff-metrics").innerHTML = ""; drawLogger(); });
$("#lg-file").addEventListener("change", async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  setRunning(false);
  const text = await file.text();
  logger.clear();
  const r = logger.ingestCSV(text);
  lg.source = "CSV upload · " + file.name; $("#lg-source").textContent = lg.source;
  $("#lg-status").textContent = "CSV: " + r.accepted + " samples ingested, " + r.malformed + " malformed, " + r.skipped + " header/comment lines skipped.";
  drawLogger();
});
$("#lg-serial").addEventListener("click", async () => {
  if (!("serial" in navigator)) { $("#lg-status").textContent = "Web Serial is not available in this browser; use the simulated stream or CSV upload."; return; }
  try {
    if(lg.reader){await lg.reader.cancel();return}
    const port = await navigator.serial.requestPort();
    await port.open({ baudRate: 115200 });
    setRunning(false);
    logger.clear();lg.port = port; lg.source = "Web Serial"; $("#lg-source").textContent = lg.source;
    const parser = logger.createSerialLineParser();
    const reader = port.readable.pipeThrough(new TextDecoderStream()).getReader();
    $("#lg-status").textContent = "Web Serial connected at 115200 baud.";
    lg.reader=reader
    const button=$("#lg-serial"),label=button.textContent
    button.textContent="Disconnect serial"
    $("#lg-run").disabled=$("#lg-file").disabled=true
    try{for(;;){ const {value,done}=await reader.read();if(done)break;parser.feed(value);drawLogger() }}
    finally{reader.releaseLock();lg.reader=null;lg.port=null;button.textContent=label;$("#lg-run").disabled=$("#lg-file").disabled=false;await port.close();$("#lg-status").textContent="Serial disconnected."}
  } catch (e) { $("#lg-status").textContent = "Web Serial not connected: " + e.message; }
});
$$("[data-marker]").forEach((b) => b.addEventListener("click", () => {
  const m = logger.mark(b.dataset.marker);
  $("#lg-status").textContent = "Marker #" + m.id + " “" + m.label + "” at " + (m.t_ms / 1000).toFixed(2) + " s.";
  drawLogger();
}));
$("#lg-csv").addEventListener("click", () => { const t = logger.toCSV(); lg.csv = t; download("bench_log.csv", t, "text/csv"); $("#lg-status").textContent = "CSV exported (" + logger.count + " samples, POSIX decimals)."; });
$("#lg-json").addEventListener("click", () => { const t = logger.toJSON(); lg.json = t; download("bench_log.json", t, "application/json"); $("#lg-status").textContent = "JSON exported (" + logger.count + " samples)."; });
$("#lg-handoff").addEventListener("click", () => {
  if (logger.count < 3) { $("#lg-status").textContent = "Log at least 3 samples before sending to the overlay."; return; }
  const inp = logger.toOverlayInput();
  const data = { t: inp.t, x: inp.x.map((v) => v / 1000) }; // overlay compares SI metres
  const wb = window.__workbench;
  const r = wb.setExternalBench(data, "bench (logger, " + lg.source + ")");
  lg.handoff = { rmse: r.rmse, mae: r.mae, lag: r.timeLag, n: r.n };
  $("#lg-handoff-metrics").innerHTML =
    '<div class="metric"><span class="row">Overlay RMSE</span><strong id="lg-rmse">' + (r.rmse * 1000).toFixed(3) + " mm</strong></div>" +
    '<div class="metric"><span class="row">Overlay MAE</span><strong>' + (r.mae * 1000).toFixed(3) + " mm</strong></div>" +
    '<div class="metric"><span class="row">Time lag</span><strong>' + (r.timeLag * 1000).toFixed(1) + " ms</strong></div>" +
    '<div class="metric"><span class="row">Samples compared</span><strong>' + r.n + "</strong></div>";
  $("#lg-status").textContent = "Sent " + logger.count + " logged samples to Bench-to-Sim Overlay.";
  wb.selectTab("tab-overlay");
});

/* ================================================================ tab + resize hooks */
$$(".wb-tabs [role=tab]").forEach((t) => t.addEventListener("click", () => {
  if (t.id === "tab-lab3d") initLab3D().then(resizeLab);
  if (t.id === "tab-actuator") drawActuator();
  if (t.id === "tab-logger") { ensureRows(); if (!lg.port && !lg.running && logger.count === 0 && !reducedMotion && !window.reopening) setRunning(true); drawLogger(); }
}));
window.addEventListener("resize", () => { resizeLab(); drawActuator(); drawLogger(); });
new MutationObserver(() => { if (lab.ready) lab.view.setTheme(theme()); drawActuator(); drawLogger(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

recomputeActuator();
ensureRows();
window.__wb2 = {
  lab, act, lg, logger,
  initLab3D, drawLogger, setRunning, recomputeActuator, drawActuator, resizeLab,
  get labState() {
    if (!lab.ready) return { ready: false, failed: lab.failed && lab.failed.message };
    const s = lab.view.snapshotState();
    return { ready: true, stencil: lab.stencil, cutawayMode: lab.view.cutawayMode, cutaway: s.cutaway, t: lab.view.play.t, frames: lab.frames, cmap: lab.cmap, fault: lab.fault, endo: lab.endo, renders: lab.renders, capsuleX: lab.view.capsule.position.x };
  },
};
document.documentElement.dataset.v2ready = "true";
