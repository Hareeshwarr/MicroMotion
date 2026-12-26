import reference from "../reference.json" with {type:"json"}
import {samplesFor} from "./trace.mjs"

/**
 * workbench.mjs — Pass 10 live Prototype Workbench.
 * Wires the verified Pass 5–9 modules into one page. No module logic is
 * re-implemented here: parsing, physics, overlay metrics, confounding,
 * units, hashing and share links all come from the imported modules.
 */
import { validateLabConfig, configHash, encodeShareLink, decodeShareLink } from "../../public/vault.js";
import { simulateCapsule, capsuleLabConfig, CAPSULE_DEFAULTS } from "../pass6/capsule-nonsmooth.mjs";
import { compareTrajectories } from "../pass6/sim-overlay.mjs";
import { ATLAS, defaultConfigFor } from "../pass8/atlas-data.mjs";
import { parseLabCommand } from "../pass8/cmdk-parser.mjs";
import { createUnitView, formatDisplay, displayUnit } from "../pass8/units.mjs";
import { createSensory } from "../pass8/sensory.mjs";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const units = createUnitView({ unitSystem: "lab", locale: "en-GB" });
const sensory = createSensory();
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

const state = {
  config: capsuleLabConfig({}),
  capsule: { f: 20, muF: CAPSULE_DEFAULTS.friction.muF, muB: CAPSULE_DEFAULTS.friction.muB, F0: CAPSULE_DEFAULTS.F0 },
  sweep: null,
  sweepToken: 0,
  overlay: { delay: 0.04, gain: 0.94, noise: 0.05, align: true },
  confound: null,
  parsed: null,
};

/* ------------------------------------------------------------ workers */
function runWorker(url, msg, onProgress) {
  return new Promise((resolve, reject) => {
    let w;
    try { w = new Worker(url, { type: "module" }); } catch (e) { reject(e); return; }
    if(String(url).endsWith("/sweep-worker.mjs"))currentSweep=w
    w.onmessage = (e) => {
      if (e.data.type === "progress") { onProgress?.(e.data); return; }
      w.terminate();
      if (e.data.type === "error") reject(new Error(e.data.message)); else resolve(e.data);
    };
    w.onerror = (e) => { w.terminate(); reject(new Error(e.message || "worker error")); };
    w.postMessage(msg);
  });
}

/* ------------------------------------------------------------ canvas helpers */
function cssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
function prepCanvas(cv) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = cv.clientWidth || 600, h = cv.clientHeight || 260;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const ctx = cv.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = cssVar("--stage-bg"); ctx.fillRect(0, 0, w, h);
  return { ctx, w, h };
}
function niceTicks(min, max, n = 5) {
  if (!(max > min)) { max = min + 1; }
  const span = max - min, raw = span / n, mag = 10 ** Math.floor(Math.log10(raw)), norm = raw / mag;
  const step = (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag;
  const out = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-12; v += step) out.push(Math.abs(v) < 1e-12 ? 0 : v);
  return out;
}
function axes(ctx, w, h, xr, yr, labels) {
  const m = { l: 64, r: 14, t: 12, b: 40 };
  const X = (x) => m.l + ((x - xr[0]) / (xr[1] - xr[0])) * (w - m.l - m.r);
  const Y = (y) => h - m.b - ((y - yr[0]) / (yr[1] - yr[0])) * (h - m.t - m.b);
  ctx.font = "11px ui-monospace, Menlo, Consolas, monospace";
  ctx.lineWidth = 1;
  ctx.strokeStyle = cssVar("--border"); ctx.fillStyle = cssVar("--text-2");
  ctx.textAlign = "right"; ctx.textBaseline = "middle";
  for (const t of niceTicks(yr[0], yr[1], 5)) {
    const y = Y(t);
    ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.moveTo(m.l, y); ctx.lineTo(w - m.r, y); ctx.stroke(); ctx.globalAlpha = 1;
    ctx.fillText(labels.fy ? labels.fy(t) : String(+t.toPrecision(3)), m.l - 6, y);
  }
  ctx.textAlign = "center"; ctx.textBaseline = "top";
  for (const t of niceTicks(xr[0], xr[1], 7)) {
    const x = X(t);
    ctx.fillText(labels.fx ? labels.fx(t) : String(+t.toPrecision(3)), x, h - m.b + 6);
  }
  ctx.strokeStyle = cssVar("--border-strong");
  ctx.beginPath(); ctx.moveTo(m.l, m.t); ctx.lineTo(m.l, h - m.b); ctx.lineTo(w - m.r, h - m.b); ctx.stroke();
  ctx.fillStyle = cssVar("--text-2");
  ctx.fillText(labels.x || "", (m.l + w - m.r) / 2, h - 16);
  ctx.save(); ctx.translate(14, (m.t + h - m.b) / 2); ctx.rotate(-Math.PI / 2); ctx.fillText(labels.y || "", 0, 0); ctx.restore();
  return { X, Y, m };
}
function polyline(ctx, xs, ys, X, Y, color, width = 1.8, dash = []) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash); ctx.beginPath();
  for (let i = 0; i < xs.length; i++) { const x = X(xs[i]), y = Y(ys[i]); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
  ctx.stroke(); ctx.restore();
}
function legendBox(ctx, items, x, y) {
  ctx.font = "12px Inter, system-ui, sans-serif"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
  for (const [label, color, dash] of items) {
    ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 2.2; ctx.setLineDash(dash || []);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 22, y); ctx.stroke(); ctx.restore();
    ctx.fillStyle = cssVar("--text"); ctx.fillText(label, x + 28, y);
    y += 17;
  }
}

/* ------------------------------------------------------------ units */
const unitOf = (q) => displayUnit(q, units.system);
const speedNum = (vSI) => formatDisplay(vSI, "speed", units.system, units.locale, { unit: false });
const lenNum = (vSI) => formatDisplay(vSI, "length", units.system, units.locale, { unit: false });
const fmtSpeed = (vSI) => speedNum(vSI) + " " + unitOf("speed");
const fmtLen = (vSI) => lenNum(vSI) + " " + unitOf("length");

/* ------------------------------------------------------------ header controls */
function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const b = $("#theme-toggle");
  b.textContent = theme === "dark" ? "Light theme" : "Dark theme";
  b.setAttribute("aria-pressed", String(theme === "light"));
  try { localStorage.setItem("mm-theme", theme); } catch { /* storage may be unavailable */ }
  redrawAll();
}
$("#theme-toggle").addEventListener("click", () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));
try { const t = localStorage.getItem("mm-theme"); if (t === "light" || t === "dark") setTheme(t); } catch { /* ignore */ }

$$("button[data-units]").forEach((b) => b.addEventListener("click", () => {
  units.applyBridgeMessage({ kind: "units.set", payload: { unitSystem: b.dataset.units } });
  $$("button[data-units]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  renderActive(); renderCapsuleOutputs(); updateCapsuleMetricsOnly(); drawTrace(); drawSweep(); drawOverlay();
}));

$("#sound-toggle").addEventListener("click", async () => {
  const on = $("#sound-toggle").getAttribute("aria-pressed") !== "true";
  if (on) await sensory.enable({ sound: true, haptics: true }); else sensory.mute();
  $("#sound-toggle").setAttribute("aria-pressed", String(on));
  $("#sound-toggle").textContent = "Sound / haptics: " + (on ? "on" : "off");
  if (on) sensory.handleCue({ kind: "bumper", intensity: 2e-4 });
});

/* ------------------------------------------------------------ tabs */
const tabs = $$(".wb-tabs [role=tab]");
function selectTab(tab, focus = false) {
  for (const t of tabs) {
    const sel = t === tab;
    t.setAttribute("aria-selected", String(sel));
    t.tabIndex = sel ? 0 : -1;
    $("#" + t.getAttribute("aria-controls")).hidden = !sel;
  }
  if (focus) tab.focus();
  document.dispatchEvent(new CustomEvent("viewchange",{detail:tab.id}));
  if (tab.id === "tab-capsule") { drawTrace(); drawSweep(); }
  if (tab.id === "tab-overlay") computeOverlay();
  if (tab.id === "tab-confound") { ensureConfound(); drawConfound(); }
}
tabs.forEach((t, i) => {
  t.addEventListener("click", () => selectTab(t));
  t.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      selectTab(tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length], true);
    }
  });
});

/* ------------------------------------------------------------ active config + verification */
function setConfig(cfg, source) {
  state.config = cfg;
  renderActive();
  $("#verify-out").innerHTML = '<p class="sub">Configuration changed (' + esc(source) + '). Press <em>Verify &amp; build share link</em>.</p>';
}
const LEN_TO_SI = { m: 1, mm: 1e-3, um: 1e-6, "µm": 1e-6, nm: 1e-9 };
const SPD_TO_SI = { "m/s": 1, "mm/s": 1e-3, "um/s": 1e-6, "µm/s": 1e-6 };
function qText(v) {
  if (v && typeof v === "object" && "value" in v) {
    const u = v.unit;
    if (units.system !== "lab") {
      if (u in LEN_TO_SI) return fmtLen(v.value * LEN_TO_SI[u]);
      if (u in SPD_TO_SI) return fmtSpeed(v.value * SPD_TO_SI[u]);
    }
    return v.value + " " + u;
  }
  return String(v);
}
function renderActive() {
  const c = state.config;
  $("#active-family").textContent = (c.family || "—") + " · " + c.module;
  const rows = [];
  for (const [k, v] of Object.entries(c.parameters || {})) rows.push("<div><dt>" + esc(k) + "</dt><dd>" + esc(qText(v)) + "</dd></div>");
  for (const [k, v] of Object.entries(c.environment || {})) if (typeof v !== "object") rows.push("<div><dt>env." + esc(k) + "</dt><dd>" + esc(v) + "</dd></div>");
  $("#active-params").innerHTML = rows.join("");
}
$("#verify-btn").addEventListener("click", async () => {
  const out = $("#verify-out");
  try {
    const errs = validateLabConfig(state.config);
    if (errs.length) { out.innerHTML = '<p class="wb-warn">Schema errors: ' + esc(errs.join("; ")) + "</p>"; return; }
    const hash = await configHash(state.config);
    const link = await encodeShareLink(state.config);
    const dec = await decodeShareLink(link);
    const ok = dec.verified !== false && dec.configHash === hash;
    const url = location.origin + "/tools/Workbench" + link;
    out.innerHTML =
      '<p><span class="tag' + (ok ? "" : " warn") + '" id="verify-badge">' + (ok ? "✓ schema valid · share link round-trip verified" : "round-trip mismatch") + "</span></p>" +
      '<p class="wb-hash" id="verify-hash">' + esc(hash) + "</p>" +
      '<div class="wb-link-row"><input type="text" id="share-link" readonly aria-label="Shareable trial link" value="' + esc(url) + '"><button type="button" id="copy-link">Copy</button></div>';
    $("#copy-link").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(url); $("#copy-link").textContent = "Copied"; }
      catch { $("#share-link").select(); $("#copy-link").textContent = "Select + copy"; }
    });
    sensory.handleCue({ kind: "bumper", intensity: 1e-4 });
  } catch (e) {
    out.innerHTML = '<p class="wb-warn">' + esc(e.message) + "</p>";
  }
});

/* ------------------------------------------------------------ Cmd+K */
function renderParsed(text) {
  const r = parseLabCommand(text);
  state.parsed = r;
  const box = $("#cmdk-result");
  const chips = r.parsedTokens.map((t) => '<span class="tag info">' + esc(t.kind) + ": " + esc(t.raw) + "</span>").join("");
  const warns = r.warnings.map((w) => '<div class="wb-warn" data-sev="' + esc(w.severity) + '" data-code="' + esc(w.code) + '"><strong>' + esc(w.code) + "</strong> · " + esc(w.message) + "</div>").join("");
  const cfg = r.config;
  const summary = Object.entries(cfg.parameters).map(([k, v]) => esc(k) + " " + esc(qText(v))).join(" · ");
  box.innerHTML =
    '<div class="wb-tokens"><span class="tag">' + esc(cfg.family) + "</span>" + chips + '<span class="tag">confidence ' + r.confidence + "</span></div>" +
    '<p class="mono" id="cmdk-config">LabConfig · ' + esc(cfg.schema) + " · " + summary + (cfg.environment?.organ ? " · organ " + esc(cfg.environment.organ) : "") + (cfg.environment?.pH !== undefined ? " · pH " + esc(cfg.environment.pH) : "") + "</p>" +
    warns +
    '<div class="wb-actions"><button type="button" class="primary" id="cmdk-apply">Apply to Workbench</button></div>';
  $("#cmdk-apply").addEventListener("click", () => applyConfig(cfg, "command bar"));
}
function applyConfig(cfg, source) {
  setConfig(structuredClone(cfg), source);
  if (cfg.family === "capsule") {
    const f = cfg.parameters?.driveFrequency;
    if (f && typeof f === "object") { state.capsule.f = Math.min(60, Math.max(5, f.value)); $("#sl-f").value = state.capsule.f; }
    selectTab($("#tab-capsule"));
    updateCapsule(false);
    setConfig(structuredClone(cfg), source);
  }
}
$("#cmdk-form").addEventListener("submit", (e) => { e.preventDefault(); renderParsed($("#cmdk-input").value); });
$$("[data-example]").forEach((b) => b.addEventListener("click", () => { $("#cmdk-input").value = b.dataset.example; renderParsed(b.dataset.example); }));
document.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); document.body.classList.add("commands"); $("#command").setAttribute("aria-expanded","true"); $("#cmdk-input").focus(); $("#cmdk-input").select(); }
});

/* ------------------------------------------------------------ Atlas */
function renderAtlas() {
  $("#atlas-grid").innerHTML = ATLAS.map((f) => {
    const errs = validateLabConfig(f.defaultLabConfig);
    return '<article class="card" data-family="' + esc(f.id) + '">' +
      '<div class="between wb-row"><h3>' + esc(f.name) + '</h3><span class="tag' + (errs.length ? " warn" : "") + '">' + (errs.length ? "schema error" : "schema ✓") + "</span></div>" +
      "<dl><dt>Scale</dt><dd>" + esc(f.scaleRegime) + "</dd><dt>Reynolds</dt><dd>" + esc(f.reynoldsRange) + "</dd>" +
      "<dt>Actuation</dt><dd>" + esc(f.actuationHardware) + "</dd><dt>Tracking</dt><dd>" + esc(f.trackingModality) + "</dd>" +
      "<dt>Top failure modes</dt><dd><ul>" + f.topFailureModes.map((m) => "<li>" + esc(m) + "</li>").join("") + "</ul></dd></dl>" +
      '<p class="disclaimer">' + esc(f.honestDisclaimer) + "</p>" +
      '<div class="actions"><button type="button" data-load="' + esc(f.id) + '">Load into Workbench</button></div></article>';
  }).join("");
  $$("[data-load]").forEach((b) => b.addEventListener("click", () => {
    const id = b.dataset.load;
    const cfg = defaultConfigFor(id);
    setConfig(cfg, "Atlas");
    $$("[data-load]").forEach((x) => { x.textContent = "Load into Workbench"; x.classList.remove("primary"); });
    b.textContent = "Loaded ✓"; b.classList.add("primary");
    if (id === "capsule") {
      const f = cfg.parameters?.driveFrequency;
      if (f && typeof f === "object") { state.capsule.f = Math.min(60, Math.max(5, f.value)); $("#sl-f").value = state.capsule.f; }
      selectTab($("#tab-capsule"));
      updateCapsule(false);
      setConfig(cfg, "Atlas");
    }
    $("#active-title").scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "nearest" });
  }));
}

/* ------------------------------------------------------------ Capsule */
let traceData = null;
function capsuleParams() {
  const c = state.capsule;
  return { f: c.f, F0: c.F0, friction: { muF: c.muF, muB: c.muB } };
}
function renderCapsuleOutputs() {
  const c = state.capsule;
  $("#out-f").textContent = c.f + " Hz";
  $("#out-muf").textContent = c.muF.toFixed(2);
  $("#out-mub").textContent = c.muB.toFixed(2);
  $("#out-f0").textContent = formatDisplay(c.F0, "force", units.system, units.locale);
}
function updateCapsuleMetricsOnly() {
  if (!traceData) return;
  const samples = traceData;
  const tail = samples.filter((s) => s.t >= 2);
  const v = tail.length > 1 ? (tail[tail.length - 1].xs - tail[0].xs) / (tail[tail.length - 1].t - tail[0].t) : 0;
  const impacts = samples.filter((s, i) => i > 0 && samples[i - 1].Fb === 0 && s.Fb !== 0).length;
  $("#capsule-metrics").innerHTML =
    '<div class="metric"><span class="row">Mean progression (t ≥ 2 s)</span><strong id="cap-v">' + esc(fmtSpeed(v)) + "</strong></div>" +
    '<div class="metric"><span class="row">Net travel in 4 s</span><strong>' + esc(fmtLen(samples[samples.length - 1].xs - samples[0].xs)) + "</strong></div>" +
    '<div class="metric"><span class="row">Bumper contact onsets</span><strong>' + impacts + "</strong></div>";
}
function updateCapsule(syncConfig) {
  renderCapsuleOutputs();
  traceData = samplesFor(capsuleParams(),250).slice(0,1001);
  updateCapsuleMetricsOnly();
  if (syncConfig) setConfig(capsuleLabConfig(capsuleParams()), "capsule controls");
  drawTrace();
  drawSweep();
}
function drawTrace() {
  const cv = $("#trace-canvas"); if (!cv || !traceData || cv.offsetParent === null) return;
  const { ctx, w, h } = prepCanvas(cv);
  const t = traceData.map((s) => s.t), xs = traceData.map((s) => s.xs), q = traceData.map((s) => s.q);
  const all = xs.concat(q);
  let lo = Math.min(...all), hi = Math.max(...all); const pad = (hi - lo) * 0.08 || 1e-4; lo -= pad; hi += pad;
  const { X, Y } = axes(ctx, w, h, [t[0], t[t.length - 1]], [lo, hi], { x: "time (s)", y: "displacement (" + unitOf("length") + ")", fy: (v) => lenNum(v) });
  polyline(ctx, t, q, X, Y, cssVar("--series-2"), 1.2);
  polyline(ctx, t, xs, X, Y, cssVar("--accent"), 2);
  legendBox(ctx, [["shell x_s", cssVar("--accent")], ["relative q = x_m − x_s", cssVar("--series-2")]], 76, 24);
}
let sweepTimer = 0, currentSweep
function defaultSweep(){
  const {F0,muF,muB}=state.capsule
  return F0===.065&&muF===.28&&muB===.28
}
function cancelSweep(){
  clearTimeout(sweepTimer);state.sweepToken++
  currentSweep?.terminate();currentSweep=null
}
$("#run-map").onclick=()=>{cancelSweep();state.mapDirty=false;runSweep()}

function scheduleSweep() {
  cancelSweep()
  if(defaultSweep()){
    state.sweep={rows:reference.rows}
    $("#sweep-status").textContent="111 frequencies · precomputed"
    renderSweepTable();drawSweep();return
  }
  state.sweep=null;$("#sweep-table").replaceChildren();drawSweep()
  $("#sweep-status").textContent = "computing…";
  $("#sweep-status").className = "tag info";
  sweepTimer = setTimeout(runSweep, 250);
}
async function runSweep() {
  $("#sweep-status").textContent="Computing frequency map…"
  const token = ++state.sweepToken;
  const c = state.capsule;
  const params = { F0: c.F0, friction: { muF: c.muF, muB: c.muB } };
  try {
    const res = await runWorker(new URL("./sweep-worker.mjs", import.meta.url), { params, fMin: 5, fMax: 60, fStep: 0.5 }, (p) => {
      if (token === state.sweepToken) $("#sweep-status").textContent = "computing… " + Math.round((100 * p.done) / p.total) + "%";
    });
    if (token !== state.sweepToken) return;
    state.sweep = res;
    $("#sweep-status").textContent = res.rows.length + " frequencies · " + (res.ms / 1000).toFixed(1) + " s · worker";
    $("#sweep-status").className = "tag";
    renderSweepTable();
    drawSweep();
  } catch (e) {
    $("#sweep-status").textContent = "sweep failed: " + e.message;
    $("#sweep-status").className = "tag warn";
  }
}
function regimeColor(r) {
  if (r.direction === "stick") return cssVar("--muted");
  if (r.direction === "reversal") return cssVar("--fault");
  if (r.period !== 1) return cssVar("--series-2");
  return cssVar("--ok");
}
function drawSweep() {
  const cv = $("#bif-canvas"); if (!cv || cv.offsetParent === null) return;
  const { ctx, w, h } = prepCanvas(cv);
  const rows = state.sweep?.rows || [];
  const vs = rows.map((r) => r.vMean);
  let lo = Math.min(0, ...vs), hi = Math.max(0, ...vs); const pad = (hi - lo) * 0.1 || 1e-4; lo -= pad; hi += pad;
  const { X, Y } = axes(ctx, w, h, [5, 60], [lo, hi], { x: "drive frequency (Hz)", y: "mean progression velocity (" + unitOf("speed") + ")", fy: (v) => speedNum(v) });
  if (lo < 0 && hi > 0) { ctx.save(); ctx.strokeStyle = cssVar("--border-strong"); ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(X(5), Y(0)); ctx.lineTo(X(60), Y(0)); ctx.stroke(); ctx.restore(); }
  if (rows.length) {
    polyline(ctx, rows.map((r) => r.f), vs, X, Y, cssVar("--text-2"), 1.2);
    for (const r of rows) {
      ctx.fillStyle = regimeColor(r);
      ctx.beginPath(); ctx.arc(X(r.f), Y(r.vMean), 3.6, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    ctx.fillStyle = cssVar("--text-2"); ctx.textAlign = "center"; ctx.fillText("Computing sweep in a background worker…", w / 2, h / 2);
  }
  const f = state.capsule.f;
  ctx.save(); ctx.strokeStyle = cssVar("--trace"); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(f), Y(lo)); ctx.lineTo(X(f), Y(hi)); ctx.stroke(); ctx.restore();
}
function renderSweepTable() {
  const rows = state.sweep?.rows || [];
  $("#sweep-table").innerHTML = "<thead><tr><th>f (Hz)</th><th>mean velocity</th><th>direction</th><th>periodicity</th><th>impacts / period</th><th>stick duty</th></tr></thead><tbody>" +
    rows.map((r) => "<tr><td>" + r.f + "</td><td>" + esc(fmtSpeed(r.vMean)) + "</td><td>" + esc(r.direction) + "</td><td>" + esc(r.periodicity) + "</td><td>" + r.impactsPerPeriod.toFixed(2) + "</td><td>" + r.stickDuty.toFixed(3) + "</td></tr>").join("") + "</tbody>";
}
[["#sl-f", "f"], ["#sl-muf", "muF"], ["#sl-mub", "muB"], ["#sl-f0", "F0"]].forEach(([sel, key]) => {
  $(sel).addEventListener("input", (e) => {
    state.capsule[key] = Number(e.target.value);
    renderCapsuleOutputs()
    clearTimeout(state.changing);if(key!=="f")state.mapDirty=true
    state.changing=setTimeout(()=>{state.changing=null;updateCapsule(true);if(state.mapDirty){scheduleSweep();state.mapDirty=false}},140)
  });
});

/* ------------------------------------------------------------ Overlay */
function gauss(seed) { // deterministic Box–Muller
  let s = seed >>> 0;
  const u = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u());
}
let overlayResult = null;
function computeOverlay() {
  const samples = samplesFor(capsuleParams(),200);
  const sim = { t: samples.map((s) => s.t), x: samples.map((s) => s.xs) };
  const o = state.overlay;
  const g = gauss(8388);
  const dtSim = sim.t[1] - sim.t[0];
  const interp = (t) => {
    if (t <= sim.t[0]) return sim.x[0];
    if (t >= sim.t[sim.t.length - 1]) return sim.x[sim.x.length - 1];
    const i = Math.min(sim.t.length - 2, Math.floor((t - sim.t[0]) / dtSim));
    const a = (t - sim.t[i]) / dtSim;
    return sim.x[i] + a * (sim.x[i + 1] - sim.x[i]);
  };
  // Synthetic tracked bench: 60 fps camera sees the capsule delayed and gain-scaled, plus seeded noise.
  const bench = { t: [], x: [] };
  for (let k = 0; k / 60 <= 5; k++) {
    const t = k / 60;
    bench.t.push(t);
    bench.x.push(o.gain * interp(Math.max(0, t - o.delay)) + o.noise * 1e-4 * g());
  }
  const ext = state.overlay.externalBench;
  if (ext) overlayResult = compareTrajectories(ext.data, sim, { originAlign: o.align, maxLag: 0.5 });
  else overlayResult = compareTrajectories(bench, sim, { originAlign: o.align, maxLag: 0.5 });
  const r = overlayResult;
  $("#overlay-metrics").innerHTML =
    '<div class="metric"><span class="row">RMSE</span><strong id="ov-rmse">' + esc(fmtLen(r.rmse)) + "</strong></div>" +
    '<div class="metric"><span class="row">MAE</span><strong id="ov-mae">' + esc(fmtLen(r.mae)) + "</strong></div>" +
    '<div class="metric"><span class="row">Max |error|</span><strong>' + esc(fmtLen(r.maxAbsError)) + "</strong></div>" +
    '<div class="metric"><span class="row">Time lag (sim vs bench)</span><strong id="ov-lag">' + (r.timeLag * 1000).toFixed(1) + " ms</strong></div>" +
    '<div class="metric"><span class="row">Net-travel bias</span><strong>' + esc(fmtLen(r.netTravelBias)) + "</strong></div>" +
    '<div class="metric"><span class="row">Samples compared</span><strong>' + r.n + "</strong></div>";
  drawOverlay();
}
function drawOverlay() {
  if (!overlayResult) return;
  const s = overlayResult.series;
  const cv = $("#overlay-canvas");
  if (cv && cv.offsetParent !== null) {
    const { ctx, w, h } = prepCanvas(cv);
    const all = s.bench.concat(s.sim);
    let lo = Math.min(...all), hi = Math.max(...all); const pad = (hi - lo) * 0.08 || 1e-4; lo -= pad; hi += pad;
    const { X, Y } = axes(ctx, w, h, [s.t[0], s.t[s.t.length - 1]], [lo, hi], { x: "time (s)", y: "position (" + unitOf("length") + ")", fy: (v) => lenNum(v) });
    polyline(ctx, s.t, s.bench, X, Y, cssVar("--trace"), 2.2);
    polyline(ctx, s.t, s.sim, X, Y, cssVar("--accent"), 1.8, [6, 4]);
    legendBox(ctx, [[state.overlay.externalBench ? state.overlay.externalBench.label : "bench (synthetic tracked)", cssVar("--trace")], ["sim (capsule-nonsmooth)", cssVar("--accent"), [6, 4]]], 76, 24);
  }
  const rc = $("#residual-canvas");
  if (rc && rc.offsetParent !== null) {
    const { ctx, w, h } = prepCanvas(rc);
    let lo = Math.min(0, ...s.residual), hi = Math.max(0, ...s.residual); const pad = (hi - lo) * 0.1 || 1e-5; lo -= pad; hi += pad;
    const { X, Y } = axes(ctx, w, h, [s.t[0], s.t[s.t.length - 1]], [lo, hi], { x: "time (s)", y: "residual (" + unitOf("length") + ")", fy: (v) => lenNum(v) });
    ctx.save(); ctx.strokeStyle = cssVar("--border-strong"); ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(X(s.t[0]), Y(0)); ctx.lineTo(X(s.t[s.t.length - 1]), Y(0)); ctx.stroke(); ctx.restore();
    polyline(ctx, s.t, s.residual, X, Y, cssVar("--series-2"), 1.6);
  }
}
function renderOverlayOutputs() {
  const o = state.overlay;
  $("#out-delay").textContent = (o.delay * 1000).toFixed(0) + " ms";
  $("#out-gain").textContent = o.gain.toFixed(2) + "×";
  $("#out-noise").textContent = o.noise.toFixed(2);
}
$("#sl-delay").addEventListener("input", (e) => { state.overlay.delay = Number(e.target.value); renderOverlayOutputs(); computeOverlay(); });
$("#sl-gain").addEventListener("input", (e) => { state.overlay.gain = Number(e.target.value); renderOverlayOutputs(); computeOverlay(); });
$("#sl-noise").addEventListener("input", (e) => { state.overlay.noise = Number(e.target.value); renderOverlayOutputs(); computeOverlay(); });
$("#cb-align").addEventListener("change", (e) => { state.overlay.align = e.target.checked; computeOverlay(); });

/* ------------------------------------------------------------ Confounding */
let confoundPromise = null;
$("#run-stiffness").onclick=()=>{
  if(!confoundPromise){$("#conf-status").textContent="Computing…";ensureConfound(true).finally(()=>{confoundPromise=null})}
}
function ensureConfound(force=false) {
  if(!force){
    if(!state.confound){state.confound=reference.sandbox;$("#conf-status").textContent="Precomputed · seed 8388";renderConfound()}
    return
  }
  if (confoundPromise) return confoundPromise;
  confoundPromise = runWorker(new URL("./confound-worker.mjs", import.meta.url), {})
    .then((res) => {
      state.confound = res.sandbox;
      $("#conf-status").textContent = "ready · " + (res.ms / 1000).toFixed(1) + " s · worker";
      $("#conf-status").className = "tag";
      renderConfound();
    })
    .catch((e) => { $("#conf-status").textContent = "failed: " + e.message; $("#conf-status").className = "tag warn"; });
  return confoundPromise;
}
function confoundScenario() {
  const fr = $("#tg-friction").checked, no = $("#tg-noise").checked, od = $("#tg-ood").checked;
  const R = state.confound.results;
  const n = Number(fr) + Number(no) + Number(od);
  if (n === 0) return ["Clean in-distribution (no confounders)", R.cleanInDistribution, "cleanInDistribution"];
  if (n === 2) {
    const key=fr?(no?"frictionNoise":"frictionOod"):"noiseOod"
    return ["Two selected shifts",R[key],key]
  }
  if (n === 3) return ["Combined confounders", R.combinedConfounded, "combinedConfounded"];
  if (fr) return ["Mucosal friction shift", R.frictionShift, "frictionShift"];
  if (no) return ["Accelerometer noise", R.sensorNoise, "sensorNoise"];
  return ["Out-of-distribution stiffness", R.outOfDistribution, "outOfDistribution"];
}
function fmtR2(b) { return b.toFixed(Math.abs(b) >= 10 ? 1 : 4); }
function renderConfound() {
  if (!state.confound) return;
  const S = state.confound.summary;
  const [label, res, key] = confoundScenario();
  $("#conf-metrics").innerHTML =
    '<div class="metric"><span class="row">Clean in-distribution R² (reference)</span><strong id="cf-clean">' + S.r2Clean.toFixed(4) + "</strong></div>" +
    '<div class="metric"><span class="row">' + esc(label) + ' · R²</span><strong id="cf-r2">' + fmtR2(res.r2) + "</strong></div>" +
    '<div class="metric"><span class="row">RMSE (N/m)</span><strong>' + res.rmse.toFixed(2) + "</strong></div>";
  $("#conf-metrics").dataset.scenario = key;
  const rows = [
    ["Clean in-distribution", S.r2Clean], ["Cross-plant, same surface", S.r2CrossPlant], ["Friction shift", S.r2FrictionShift],
    ["Sensor noise", S.r2SensorNoise], ["Out-of-distribution", S.r2OOD], ["Combined", S.r2Combined],
  ];
  $("#conf-table").innerHTML = "<thead><tr><th>Scenario</th><th>R²</th></tr></thead><tbody>" +
    rows.map(([a, b]) => "<tr><td>" + a + "</td><td>" + fmtR2(b) + "</td></tr>").join("") + "</tbody>";
  drawConfound();
}
function drawConfound() {
  const cv = $("#conf-canvas"); if (!cv || !state.confound || cv.offsetParent === null) return;
  const { ctx, w, h } = prepCanvas(cv);
  const [, res] = confoundScenario();
  const clean = state.confound.results.cleanInDistribution.rows;
  const pts = res.rows;
  const xs = pts.map((p) => p.k).concat(clean.map((p) => p.k));
  const ys = pts.map((p) => p.predicted).concat(clean.map((p) => p.predicted));
  let lo = Math.min(...xs, ...ys, 25), hi = Math.max(...xs, ...ys, 75);
  const pad = (hi - lo) * 0.06; lo -= pad; hi += pad;
  const { X, Y } = axes(ctx, w, h, [lo, hi], [lo, hi], { x: "true stiffness k (N/m)", y: "predicted k (N/m)" });
  ctx.save(); ctx.strokeStyle = cssVar("--border-strong"); ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(X(lo), Y(lo)); ctx.lineTo(X(hi), Y(hi)); ctx.stroke(); ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.rect(64, 12, w - 78, h - 52); ctx.clip();
  ctx.fillStyle = cssVar("--muted");
  for (const p of clean) { ctx.beginPath(); ctx.arc(X(p.k), Y(p.predicted), 4, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = cssVar("--trace");
  for (const p of pts) { ctx.beginPath(); ctx.arc(X(p.k), Y(p.predicted), 5, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  legendBox(ctx, [["clean in-distribution", cssVar("--muted")], ["selected scenario", cssVar("--trace")], ["ideal y = x", cssVar("--border-strong"), [5, 4]]], 76, 24);
}
["#tg-friction", "#tg-noise", "#tg-ood"].forEach((s) => $(s).addEventListener("change", () => {
  renderConfound();
  if ($(s).checked) sensory.handleCue({ kind: "fault" });
}));

/* ------------------------------------------------------------ boot */
function redrawAll() { drawTrace(); drawSweep(); drawOverlay(); drawConfound(); }
let resizeTimer = 0;
window.addEventListener("resize", () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(redrawAll, 80); });

renderAtlas();
renderActive();
renderParsed($("#cmdk-input").value);
renderOverlayOutputs();
computeOverlay();
updateCapsule(false);
scheduleSweep();
ensureConfound();
window.__workbench = { state, units, sensory, get overlay() { return overlayResult; },
    applyConfig, setConfig, redrawAll, computeOverlay, flush(){if(state.changing){clearTimeout(state.changing);state.changing=null;updateCapsule(true);if(state.mapDirty){state.mapDirty=false;scheduleSweep()}}}, setExternalBench(data, label) { state.overlay.externalBench = data ? { data, label: label || "bench (logger handoff)" } : null; computeOverlay(); return overlayResult; },
    selectTab(id) { const t = document.getElementById(id); if (t) selectTab(t); } };
document.documentElement.dataset.ready = "true";
