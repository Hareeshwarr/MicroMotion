/**
 * actuator.mjs — Pneumatic Peristalsis Sequencer for a programmable artificial colon
 * (multi-chamber pneumatic phantom, the bench Dr Andrew Bickerdike builds).
 *
 * Generates synchronised chamber pressure waveforms for 4–8 pneumatic chambers:
 *   p_i(t) = p_base + (p_peak_eff - p_base) * s( phi_i(t) )
 *   phi_i(t) = frac( t / T - i * dPhi )          dPhi = phase lag in cycles
 *   s(phi)   = raised cosine over the duty window: 0.5 (1 - cos(2 pi phi / duty)), phi < duty
 *
 * Inter-chamber delay  dt_i = dPhi * T  (s).
 * Wave speed          c    = pitch / dt_i  (mm/s)  — reported, or used to derive dPhi.
 * Net wave phase      Phi(t) = frac(t / T)          (0 at chamber 0 inflation start)
 * Wave-front position x(t) = pitch * (t / dt_i mod N)  (mm along the chamber array)
 *
 * Safety: a hard over-pressure interlock clamps the peak setpoint to
 * safetyCapKPa and reports clamped=true with an explicit warning. The cap
 * itself is limited to HARD_MAX_CAP_KPA so a caller cannot disable it by
 * passing an enormous cap.
 *
 * Illustrative bench parameters: the default 30 kPa cap is a placeholder and
 * must be set from the rated pressure of the actual chambers and tubing.
 *
 * Exports are POSIX ("." decimal, no grouping) via Pass 8 units.mjs.
 */

import { formatExportPOSIX } from "../pass8/units.mjs";

export const ACTUATOR_VERSION = "actuator/1.0.0";
export const KPA_PER_MMHG = 0.133322387415;
export const HARD_MAX_CAP_KPA = 100; // absolute ceiling on the configurable cap

export const ACTUATOR_DEFAULTS = Object.freeze({
  chambers: 6,
  peakPressure: 20,
  pressureUnit: "kPa",       // "kPa" | "mmHg"
  baselinePressure: 0,       // same unit as peakPressure
  cyclePeriodS: 4,
  chamberPitchMm: 25,
  phaseLag: null,            // cycles between adjacent chambers; null -> derive from waveSpeed
  waveSpeedMmS: 12.5,        // used when phaseLag is null
  dutyCycle: 0.35,
  safetyCapKPa: 30,
  durationS: 12,
  sampleRateHz: 100,
});

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const frac = (x) => x - Math.floor(x);

export function toKPa(value, unit = "kPa") {
  if (!Number.isFinite(value)) throw new TypeError("pressure must be finite");
  if (unit === "kPa") return value;
  if (unit === "mmHg") return value * KPA_PER_MMHG;
  throw new RangeError("unknown pressure unit " + unit);
}
export function fromKPa(valueKPa, unit = "kPa") {
  if (unit === "kPa") return valueKPa;
  if (unit === "mmHg") return valueKPa / KPA_PER_MMHG;
  throw new RangeError("unknown pressure unit " + unit);
}

/** Validate and normalise sequencer settings. Never throws on unsafe pressure: it clamps and flags. */
export function normaliseActuatorConfig(input = {}) {
  const c = { ...ACTUATOR_DEFAULTS, ...input };
  const warnings = [];
  let chambers = Math.round(Number(c.chambers));
  if (!Number.isFinite(chambers)) throw new TypeError("chambers must be a number");
  if (chambers < 4 || chambers > 8) {
    warnings.push({ code: "chambers-clamped", message: "Chamber count " + chambers + " is outside 4–8; clamped." });
    chambers = clamp(chambers, 4, 8);
  }
  const unit = c.pressureUnit;
  const peakReqKPa = toKPa(Number(c.peakPressure), unit);
  const baseKPa = toKPa(Number(c.baselinePressure), unit);
  if (baseKPa < 0) throw new RangeError("baseline pressure must be >= 0");
  let cap = Number(c.safetyCapKPa);
  if (!Number.isFinite(cap) || cap <= 0) throw new RangeError("safetyCapKPa must be > 0");
  if (cap > HARD_MAX_CAP_KPA) {
    warnings.push({ code: "cap-limited", message: "Safety cap " + cap + " kPa exceeds the hard ceiling " + HARD_MAX_CAP_KPA + " kPa; cap limited." });
    cap = HARD_MAX_CAP_KPA;
  }
  if (baseKPa >= cap) throw new RangeError("baseline pressure must be below the safety cap");
  let peakEffKPa = peakReqKPa;
  let clamped = false;
  if (peakReqKPa > cap) {
    clamped = true;
    peakEffKPa = cap;
    warnings.push({
      code: "over-pressure",
      message: "Over-pressure interlock: requested peak " + peakReqKPa.toFixed(2) + " kPa (" + (peakReqKPa / KPA_PER_MMHG).toFixed(1) +
        " mmHg) exceeds the safety cap " + cap.toFixed(2) + " kPa; setpoint clamped to the cap.",
    });
  }
  if (peakReqKPa < baseKPa) {
    peakEffKPa = baseKPa;
    warnings.push({ code: "peak-below-baseline", message: "Peak pressure below baseline; chambers stay at baseline." });
  }
  const T = Number(c.cyclePeriodS);
  if (!(T > 0)) throw new RangeError("cyclePeriodS must be > 0");
  const pitch = Number(c.chamberPitchMm);
  if (!(pitch > 0)) throw new RangeError("chamberPitchMm must be > 0");
  const duty = Number(c.dutyCycle);
  if (!(duty > 0 && duty <= 1)) throw new RangeError("dutyCycle must be in (0, 1]");

  let dPhi, waveSpeed, lagSource;
  if (c.phaseLag !== null && c.phaseLag !== undefined && c.phaseLag !== "") {
    dPhi = Number(c.phaseLag);
    if (!Number.isFinite(dPhi)) throw new TypeError("phaseLag must be finite");
    lagSource = "phaseLag";
    const dt = dPhi * T;
    waveSpeed = dt !== 0 ? pitch / dt : Infinity; // negative lag -> retrograde wave (negative speed)
  } else {
    const v = Number(c.waveSpeedMmS);
    if (!Number.isFinite(v) || v === 0) throw new RangeError("waveSpeedMmS must be non-zero");
    dPhi = pitch / v / T;
    waveSpeed = v;
    lagSource = "waveSpeed";
  }
  if (Math.abs(dPhi) >= 1) warnings.push({ code: "lag-wraps", message: "Phase lag ≥ 1 cycle: adjacent chambers inflate in a wrapped order." });
  return {
    chambers, pressureUnit: unit,
    peakRequestedKPa: peakReqKPa, peakEffectiveKPa: peakEffKPa, baselineKPa: baseKPa,
    safetyCapKPa: cap, clamped, warnings,
    cyclePeriodS: T, chamberPitchMm: pitch, dutyCycle: duty,
    phaseLagCycles: dPhi, interChamberDelayS: dPhi * T, waveSpeedMmS: waveSpeed, lagSource,
    durationS: Number(c.durationS) > 0 ? Number(c.durationS) : ACTUATOR_DEFAULTS.durationS,
    sampleRateHz: Number(c.sampleRateHz) > 0 ? Number(c.sampleRateHz) : ACTUATOR_DEFAULTS.sampleRateHz,
  };
}

/** Normalised inflation shape in [0, 1] for a chamber phase in [0, 1). */
export function pulseShape(phi, duty) {
  const p = frac(phi);
  if (p >= duty) return 0;
  return 0.5 * (1 - Math.cos((2 * Math.PI * p) / duty));
}

/** Chamber pressures (kPa) at time t (s) for a normalised config. */
export function chamberPressuresAt(cfg, t) {
  const out = new Float64Array(cfg.chambers);
  for (let i = 0; i < cfg.chambers; i++) {
    const phi = t / cfg.cyclePeriodS - i * cfg.phaseLagCycles;
    out[i] = cfg.baselineKPa + (cfg.peakEffectiveKPa - cfg.baselineKPa) * pulseShape(phi, cfg.dutyCycle);
  }
  return out;
}

export function netWavePhase(cfg, t) { return frac(t / cfg.cyclePeriodS); }

export function waveFrontMm(cfg, t) {
  const dt = cfg.interChamberDelayS;
  if (!Number.isFinite(dt) || dt === 0) return 0;
  const span = cfg.chambers;
  const u = t / dt;
  return cfg.chamberPitchMm * (u - Math.floor(u / span) * span);
}

/** Full schedule: time series for every chamber plus wave phase and front. */
export function generateSchedule(input = {}) {
  const cfg = normaliseActuatorConfig(input);
  const n = Math.floor(cfg.durationS * cfg.sampleRateHz + 1e-9) + 1;
  const t = new Float64Array(n);
  const chambers = Array.from({ length: cfg.chambers }, () => new Float64Array(n));
  const phase = new Float64Array(n);
  const front = new Float64Array(n);
  let maxOut = -Infinity;
  for (let k = 0; k < n; k++) {
    const tk = k / cfg.sampleRateHz;
    t[k] = tk;
    const p = chamberPressuresAt(cfg, tk);
    for (let i = 0; i < cfg.chambers; i++) { chambers[i][k] = p[i]; if (p[i] > maxOut) maxOut = p[i]; }
    phase[k] = netWavePhase(cfg, tk);
    front[k] = waveFrontMm(cfg, tk);
  }
  // Valve events: inflation start / peak / end per chamber per cycle.
  const events = [];
  const cycles = Math.ceil(cfg.durationS / cfg.cyclePeriodS) + cfg.chambers + 1;
  for (let i = 0; i < cfg.chambers; i++) {
    for (let m = -cfg.chambers - 1; m <= cycles; m++) {
      const tStart = (m + i * cfg.phaseLagCycles) * cfg.cyclePeriodS;
      const tPeak = tStart + 0.5 * cfg.dutyCycle * cfg.cyclePeriodS;
      const tEnd = tStart + cfg.dutyCycle * cfg.cyclePeriodS;
      if (tStart >= -1e-12 && tStart <= cfg.durationS + 1e-12) events.push({ t: Math.max(0, tStart), chamber: i, event: "inflate_start" });
      if (tPeak >= -1e-12 && tPeak <= cfg.durationS + 1e-12) events.push({ t: Math.max(0, tPeak), chamber: i, event: "peak" });
      if (tEnd >= -1e-12 && tEnd <= cfg.durationS + 1e-12) events.push({ t: Math.max(0, tEnd), chamber: i, event: "deflate_end" });
    }
  }
  events.sort((a, b) => a.t - b.t || a.chamber - b.chamber);
  return { schema: "micromotion.pneumatic-schedule/1", config: cfg, t, chambers, phase, front, maxOutputKPa: maxOut, events, n };
}

const f = (v, d = 6) => (Number.isFinite(v) ? formatExportPOSIX(Number(v.toFixed(d))) : "");

export function scheduleToCSV(s, opts = {}) {
  const unit = opts.unit ?? "kPa";
  const suffix = unit === "mmHg" ? "mmhg" : "kpa";
  const head = ["t_s"];
  for (let i = 0; i < s.config.chambers; i++) head.push("chamber_" + (i + 1) + "_" + suffix);
  head.push("wave_phase", "wave_front_mm");
  const lines = [
    "# micromotion.pneumatic-schedule/1 chambers=" + s.config.chambers + " peak_kpa=" + f(s.config.peakEffectiveKPa) +
      " cap_kpa=" + f(s.config.safetyCapKPa) + " clamped=" + s.config.clamped + " phase_lag_cycles=" + f(s.config.phaseLagCycles) +
      " wave_speed_mm_s=" + f(s.config.waveSpeedMmS) + " duty=" + f(s.config.dutyCycle),
    head.join(","),
  ];
  for (let k = 0; k < s.n; k++) {
    const row = [f(s.t[k])];
    for (let i = 0; i < s.config.chambers; i++) row.push(f(fromKPa(s.chambers[i][k], unit), 5));
    row.push(f(s.phase[k]), f(s.front[k], 4));
    lines.push(row.join(","));
  }
  return lines.join("\n") + "\n";
}

export function scheduleToJSON(s) {
  const c = s.config;
  const obj = {
    schema: s.schema,
    generator: ACTUATOR_VERSION,
    config: {
      chambers: c.chambers,
      peakRequestedKPa: c.peakRequestedKPa, peakEffectiveKPa: c.peakEffectiveKPa,
      peakEffectiveMmHg: fromKPa(c.peakEffectiveKPa, "mmHg"),
      baselineKPa: c.baselineKPa, safetyCapKPa: c.safetyCapKPa, clamped: c.clamped,
      cyclePeriodS: c.cyclePeriodS, chamberPitchMm: c.chamberPitchMm, dutyCycle: c.dutyCycle,
      phaseLagCycles: c.phaseLagCycles, interChamberDelayS: c.interChamberDelayS,
      waveSpeedMmS: Number.isFinite(c.waveSpeedMmS) ? c.waveSpeedMmS : null,
      sampleRateHz: c.sampleRateHz, durationS: c.durationS,
    },
    warnings: c.warnings,
    events: s.events.map((e) => ({ t_s: Number(e.t.toFixed(6)), chamber: e.chamber + 1, event: e.event })),
    samples: Array.from({ length: s.n }, (_, k) => ({
      t_s: Number(s.t[k].toFixed(6)),
      p_kpa: Array.from(s.chambers, (ch) => Number(ch[k].toFixed(5))),
      wave_phase: Number(s.phase[k].toFixed(6)),
      wave_front_mm: Number(s.front[k].toFixed(4)),
    })),
  };
  // JSON.stringify uses "." decimals natively; guard against non-finite values becoming null silently.
  return JSON.stringify(obj, (k, v) => (typeof v === "number" && !Number.isFinite(v) ? null : v), 1);
}
