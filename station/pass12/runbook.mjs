/**
 * runbook.mjs — Prototype Runbook & Failure-Mode Troubleshooting Matrix.
 *
 * For each of the 9 atlas families (atlas-data.mjs):
 *   - setup checklist (seeded from the family's atlas runbookChecks + bench-wide checks)
 *   - wiring / calibration log (timestamped entries)
 *   - Symptom → Likely Cause → Diagnostic Check → Fix troubleshooting matrix
 *     (deep bench detail for capsule and helical)
 *
 * State persists through a storage adapter (localStorage in the browser,
 * in-memory in Node or when storage is blocked). Exports: Markdown and JSON.
 * Checklist guidance is bench practice, not calibrated acceptance limits.
 */

import { ATLAS, FAMILIES, getFamily } from "../pass8/atlas-data.mjs";

export const RUNBOOK_VERSION = "runbook/1.0.0";
export const RUNBOOK_SCHEMA = "micromotion.runbook/1";
export const STORAGE_KEY = "micromotion.runbook.v1";

const BENCH_WIDE = [
  { id: "bw-safety", text: "Bench safety: eye protection for lasers/UV, coil current limits set, emergency stop reachable", phase: "before" },
  { id: "bw-power", text: "Power supplies and drivers powered in order; grounds common; cables strain-relieved", phase: "before" },
  { id: "bw-scale", text: "Camera scale calibrated (stage micrometer or A4 Jig target) and µm/px recorded", phase: "before" },
  { id: "bw-repeat", text: "At least 3 repeats per condition; record ambient temperature", phase: "during" },
  { id: "bw-export", text: "Raw video + Tracker CSV archived with run ID before clearing the bench", phase: "after" },
];

/** Family-specific troubleshooting rows. capsule and helical carry deep bench detail. */
const MATRIX = {
  capsule: [
    { symptom: "Capsule does not move, internal mass audibly oscillating", cause: "Drive force below breakaway: static friction × normal load exceeds peak internal force transmitted through impacts", diagnostic: "Incline test: tilt the surface until the capsule slides; µ_s ≈ tan(θ). Compare peak drive force with µ_s·M·g", fix: "Increase drive amplitude or frequency within the motor rating, reduce normal load (lighter shell), or change the contact surface; re-run the incline test" },
    { symptom: "Capsule moves backwards (against intended direction)", cause: "Backward friction exceeds the forward-friction margin; anisotropic feet/contacts mounted reversed or worn", diagnostic: "Incline test in both directions to get µ_forward and µ_backward separately; inspect contact orientation under magnification", fix: "Re-orient or replace the anisotropic contacts; check the drive waveform asymmetry; confirm on the bifurcation map which frequency windows reverse" },
    { symptom: "Capsule sticks intermittently on wet or compliant mucosa / phantom", cause: "Adhesion and viscous drag of the wet film add a stick phase; contact compliance lowers impact restitution", diagnostic: "Compare dry vs wet runs at the same drive; log accelerometer trace for long zero-velocity plateaus between impacts", fix: "Adjust drive frequency away from the sticking window, change surface lubrication protocol, record fluid and surface condition in the run log" },
    { symptom: "Progression speed jumps or drops abruptly with small frequency changes", cause: "Period-doubling or chaotic windows of the vibro-impact dynamics; grazing contacts", diagnostic: "Sweep frequency in ≤ 0.5 Hz steps both upward and downward (hysteresis); plot shell displacement per cycle and check for alternating amplitudes", fix: "Operate inside a verified periodic forward window with margin; report the window edges rather than a single frequency" },
    { symptom: "Accelerometer misses impacts or shows clipped peaks", cause: "Sample rate < 2 kHz or sensor range too low for impact accelerations", diagnostic: "Check logger sample timestamps and count saturated samples; compare impact count with high-speed video", fix: "Raise sample rate to ≥ 2 kHz, increase sensor range, or add an anti-alias filter matched to the new rate" },
    { symptom: "Sim-to-bench overlay shows growing residual over time", cause: "Wrong spring stiffness, mass or friction in the model; camera timebase offset", diagnostic: "Re-measure spring stiffness from static deflection and masses on a balance; cross-correlate bench and sim to estimate lag", fix: "Update model parameters from measurements, align timebases, then report RMSE and lag rather than tuning until it fits" },
  ],
  helical: [
    { symptom: "Swimmer wobbles and net speed collapses as frequency rises", cause: "Step-out: drive frequency above the synchronous frequency where magnetic torque can no longer balance viscous torque", diagnostic: "Sweep frequency upward in small steps and plot axial speed; step-out is at the speed peak. Model value ≈ 33.2 Hz at 6 mT, 2.5 mPa·s (not a bench measurement)", fix: "Drive below the measured step-out with margin, or raise field strength / lower viscosity; record the measured step-out per swimmer" },
    { symptom: "Swimmer drifts sideways or sticks to channel walls", cause: "Wall attraction and hydrodynamic boundary effects in narrow channels; field not aligned with channel axis", diagnostic: "Compare trajectories in wide vs narrow channels; check field direction with a Hall probe or compass at the workspace", fix: "Align the rotation axis with the channel, use wider channels for characterisation, log distance to wall" },
    { symptom: "Motion dominated by random jitter at the smallest sizes", cause: "Brownian diffusion comparable to propulsion at low Péclet number", diagnostic: "With field off, compute MSD from tracked positions; compare diffusion displacement per frame with propelled displacement", fix: "Use longer tracks and ensemble averaging; report diffusion separately; consider larger swimmers for the demonstration" },
    { symptom: "Speed differs between runs at identical settings", cause: "Viscosity change with temperature, coil heating, or field calibration drift", diagnostic: "Record fluid temperature at start and end; re-check field with gaussmeter at workspace centre (within ±5 % of setpoint)", fix: "Thermally equilibrate, re-calibrate coils, and include temperature as a recorded covariate" },
    { symptom: "Tracker loses the swimmer or speed trace spikes", cause: "Motion blur at high rotation rate, low contrast, or out-of-focus frames", diagnostic: "Inspect flagged frames in Tracker; check exposure time vs rotation period", fix: "Shorten exposure, improve illumination, refocus; exclude or flag corrupted frames rather than interpolating silently" },
  ],
  swarm: [
    { symptom: "Particles clump irreversibly", cause: "Remnant magnetisation or insufficient dispersion", diagnostic: "Microscope check for aggregates at t = 0 and after field off", fix: "Sonicate before loading, use fresh suspension, lower concentration" },
    { symptom: "Swarm spreads and breaks up under flow", cause: "Flow shear exceeds magnetic confinement", diagnostic: "Compare spread with and without flow at the same field", fix: "Increase field strength or reduce flow; report both conditions" },
    { symptom: "Swarm moves differently across the workspace", cause: "Uneven field gradient", diagnostic: "Map field with gaussmeter on a grid", fix: "Centre the workspace in the uniform region; record uniformity map" },
  ],
  janus: [
    { symptom: "Speed decays over minutes", cause: "Fuel depletion", diagnostic: "Compare speed early vs late in the same recording; check fuel batch age", fix: "Use fresh fuel, shorten runs, report time since loading" },
    { symptom: "Motor stalls or spins in place", cause: "Bubble pinning on the catalytic cap", diagnostic: "High-magnification view of the cap for attached bubbles", fix: "Degas solution, adjust surfactant, clean caps" },
    { symptom: "Little or no motion with fresh fuel", cause: "Surface contamination killing catalysis", diagnostic: "SEM/optical check of half-coating on a sample", fix: "Clean substrate and particles; verify coating" },
  ],
  bubble: [
    { symptom: "Robot travels in erratic directions", cause: "Bubble jet direction instability", diagnostic: "High-speed video ≥ 1000 fps of bubble release", fix: "Check geometry symmetry and surfactant; report directionality" },
    { symptom: "Bubble generation weak or absent", cause: "Surfactant dependence or fuel exhaustion", diagnostic: "Record surfactant type/concentration and fuel age", fix: "Use the specified surfactant concentration; refresh fuel" },
  ],
  acoustic: [
    { symptom: "Trapping weakens during a long run", cause: "Resonance drift with temperature", diagnostic: "Impedance sweep before and after the run; log chamber temperature", fix: "Re-tune frequency to resonance, stabilise temperature" },
    { symptom: "Particles circulate instead of trapping", cause: "Acoustic streaming", diagnostic: "Tracer particles to visualise streaming", fix: "Adjust amplitude/frequency; separate streaming from radiation-force motion in analysis" },
    { symptom: "Particles collect away from intended node", cause: "Node migration or chamber mode change", diagnostic: "Map node positions with tracers", fix: "Verify chamber dimensions and frequency; re-map nodes" },
  ],
  gripper: [
    { symptom: "Payload stays attached after opening", cause: "Stiction on release", diagnostic: "Release test on 10 payloads; count failures", fix: "Surface treatment, release vibration, or payload coating" },
    { symptom: "Jaw opening no longer matches calibration", cause: "Jaw fatigue or plastic set", diagnostic: "Inspect jaws after cycling; compare opening vs field curve", fix: "Replace jaws, reduce cycle amplitude, re-calibrate" },
    { symptom: "Payload drops during transport", cause: "Payload slip", diagnostic: "Measure holding force estimate vs transport acceleration", fix: "Increase holding force or slow transport" },
  ],
  cilia: [
    { symptom: "Coordinated wave disappears", cause: "Metachronal wave breakdown", diagnostic: "Side-view video of phase lag between neighbouring cilia", fix: "Check spacing, drive uniformity and cilia integrity" },
    { symptom: "Cilia lie flat or clump", cause: "Collapse / clumping", diagnostic: "Confirm cilia upright before run", fix: "Re-fabricate or separate cilia; check storage conditions" },
    { symptom: "Tracers barely move", cause: "Low net transport (reciprocal beat)", diagnostic: "Track tracers over several beat cycles", fix: "Tune beat asymmetry; verify beat plane focus" },
  ],
  "shape-memory": [
    { symptom: "Cycle rate limited", cause: "Slow passive cooling", diagnostic: "Thermocouple trace of heating and cooling phases", fix: "Reduce ambient temperature, improve heat sinking, lengthen off-time" },
    { symptom: "Surrounding material affected", cause: "Thermal damage from overheating", diagnostic: "Thermocouple on actuator and nearby surface", fix: "Limit duty cycle and peak temperature" },
    { symptom: "Stroke changes over repeated cycles", cause: "Training drift", diagnostic: "Compare deflection at cycle 1 vs cycle N", fix: "Re-train or pre-cycle before measurement; report cycle count" },
  ],
};

function clone(v) { return JSON.parse(JSON.stringify(v)); }

export function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } };
}

function safeStorage(storage) {
  if (storage && typeof storage.getItem === "function") return storage;
  try {
    if (typeof localStorage !== "undefined") { localStorage.getItem(STORAGE_KEY); return localStorage; }
  } catch { /* blocked storage */ }
  return memoryStorage();
}

export function checklistFor(family) {
  const f = getFamily(family);
  if (!f) throw new Error("unknown family: " + family);
  const fam = (f.runbookChecks || []).map((text, i) => ({ id: family + "-rc" + (i + 1), text, phase: "family" }));
  return [BENCH_WIDE[0], BENCH_WIDE[1], BENCH_WIDE[2], ...fam, BENCH_WIDE[3], BENCH_WIDE[4]].map((c) => ({ ...c, done: false }));
}

export function troubleshootingFor(family) {
  if (!FAMILIES.includes(family)) throw new Error("unknown family: " + family);
  return clone(MATRIX[family] || []);
}

export function validateMatrix() {
  const problems = [];
  for (const fam of FAMILIES) {
    const rows = MATRIX[fam];
    if (!rows || rows.length < 2) problems.push(fam + ": fewer than 2 rows");
    for (const r of rows || []) for (const k of ["symptom", "cause", "diagnostic", "fix"]) if (!r[k] || typeof r[k] !== "string") problems.push(fam + ": missing " + k);
  }
  return { ok: problems.length === 0, problems, families: FAMILIES.length, rows: FAMILIES.reduce((n, f) => n + (MATRIX[f] || []).length, 0) };
}

export function createRunbook(opts = {}) {
  const storage = safeStorage(opts.storage);
  const now = opts.now || (() => new Date().toISOString());
  let state = { schema: RUNBOOK_SCHEMA, version: RUNBOOK_VERSION, family: "capsule", families: {}, updatedAt: null };

  function fam(id) {
    if (!FAMILIES.includes(id)) throw new Error("unknown family: " + id);
    if (!state.families[id]) state.families[id] = { checklist: checklistFor(id), calibrationLog: [], notes: "" };
    return state.families[id];
  }

  function persist() {
    state.updatedAt = now();
    try { storage.setItem(STORAGE_KEY, JSON.stringify(state)); return true; } catch { return false; }
  }

  function restore() {
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const p = JSON.parse(raw);
      if (!p || p.schema !== RUNBOOK_SCHEMA || typeof p.families !== "object") return false;
      state = p;
      if (!FAMILIES.includes(state.family)) state.family = "capsule";
      return true;
    } catch { return false; }
  }

  const api = {
    restore,
    restoreFamily(s){
      if(!s||!FAMILIES.includes(s.family))return
      state.family=s.family
      state.families[s.family]={checklist:clone(s.checklist),calibrationLog:clone(s.calibrationLog),notes:s.notes}
      persist()
    },
    save: persist,
    get family() { return state.family; },
    setFamily(id) { fam(id); state.family = id; persist(); return api.snapshot(); },
    snapshot() { const f = fam(state.family); return { family: state.family, checklist: clone(f.checklist), calibrationLog: clone(f.calibrationLog), notes: f.notes, matrix: troubleshootingFor(state.family), updatedAt: state.updatedAt }; },
    toggleCheck(checkId, done) {
      const c = fam(state.family).checklist.find((x) => x.id === checkId);
      if (!c) throw new Error("unknown checklist item: " + checkId);
      c.done = done === undefined ? !c.done : !!done;
      persist();
      return c.done;
    },
    progress() { const cl = fam(state.family).checklist; const done = cl.filter((c) => c.done).length; return { done, total: cl.length, fraction: cl.length ? done / cl.length : 0 }; },
    addCalibration(entry) {
      if (!entry || !entry.item) throw new Error("calibration entry needs an item");
      const value = entry.value === undefined || entry.value === "" ? "" : Number(entry.value);
      if (value !== "" && !Number.isFinite(value)) throw new Error("calibration value must be numeric");
      const log = fam(state.family).calibrationLog;
      const rec = { id: "cal-" + (log.length + 1) + "-" + Date.now().toString(36), at: now(), item: String(entry.item), value, unit: String(entry.unit || ""), note: String(entry.note || "") };
      log.push(rec);
      persist();
      return clone(rec);
    },
    removeCalibration(id) { const f = fam(state.family); const n = f.calibrationLog.length; f.calibrationLog = f.calibrationLog.filter((c) => c.id !== id); persist(); return f.calibrationLog.length < n; },
    setNotes(text) { fam(state.family).notes = String(text ?? ""); persist(); },
    search(query) {
      const q = String(query || "").trim().toLowerCase();
      const rows = troubleshootingFor(state.family);
      if (!q) return rows;
      return rows.filter((r) => [r.symptom, r.cause, r.diagnostic, r.fix].some((s) => s.toLowerCase().includes(q)));
    },
    reset(family = state.family) { delete state.families[family]; fam(family); persist(); return api.snapshot(); },
    toJSON() {
      const all = {};
      for (const id of FAMILIES) if (state.families[id]) all[id] = { ...clone(state.families[id]), matrix: troubleshootingFor(id) };
      return JSON.stringify({ schema: RUNBOOK_SCHEMA, version: RUNBOOK_VERSION, exportedAt: now(), activeFamily: state.family, families: all }, null, 2);
    },
    toMarkdown(family = state.family) {
      const f = fam(family);
      const meta = getFamily(family);
      const L = [];
      L.push("# MicroMotion Prototype Runbook — " + meta.name, "");
      L.push("- Family: `" + family + "`");
      L.push("- Actuation: " + meta.actuationHardware);
      L.push("- Tracking: " + meta.trackingModality);
      const done = f.checklist.filter((c) => c.done).length;
      L.push("- Checklist progress: " + done + " / " + f.checklist.length);
      L.push("- Exported: " + now(), "");
      L.push("## Setup checklist", "");
      for (const c of f.checklist) L.push("- [" + (c.done ? "x" : " ") + "] " + c.text);
      L.push("", "## Wiring & calibration log", "");
      if (!f.calibrationLog.length) L.push("_No calibration entries recorded._");
      else {
        L.push("| # | Time | Item | Value | Unit | Note |", "|---|---|---|---|---|---|");
        f.calibrationLog.forEach((c, i) => L.push("| " + (i + 1) + " | " + c.at + " | " + md(c.item) + " | " + (c.value === "" ? "" : String(c.value)) + " | " + md(c.unit) + " | " + md(c.note) + " |"));
      }
      L.push("", "## Troubleshooting matrix", "");
      L.push("| Symptom | Likely cause | Diagnostic check | Fix |", "|---|---|---|---|");
      for (const r of troubleshootingFor(family)) L.push("| " + md(r.symptom) + " | " + md(r.cause) + " | " + md(r.diagnostic) + " | " + md(r.fix) + " |");
      if (f.notes) L.push("", "## Notes", "", f.notes);
      L.push("", "> " + meta.honestDisclaimer, "");
      return L.join("\n");
    },
  };
  fam(state.family);
  return api;
}

function md(s) { return String(s ?? "").replace(/\|/g, "\\|").replace(/\n/g, " "); }

export { ATLAS, FAMILIES };
