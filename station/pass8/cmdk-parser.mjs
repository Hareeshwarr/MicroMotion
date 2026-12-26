/*!
 * MicroMotion cmdk-parser.mjs — offline, deterministic natural-language lab command bar
 * Pass 8, 26 December 2026. No network, no API key, no model. Pure string rules.
 *
 * parseLabCommand(text) -> { config, fault, warnings, parsedTokens, confidence }
 *   config   micromotion.labconfig/1 (passes vault.js validateLabConfig)
 *   fault    { type, ... } | null, types aligned with Pass 7 endoscope-bridge FAULT_TYPES
 *            plus "friction-jump" (physics fault for the capsule model)
 *   warnings [{ code, severity: "info"|"warn", message }] from the sanity checker
 */

import { FAMILIES, defaultConfigFor, getFamily } from "./atlas-data.mjs";

export const PARSER_VERSION = "cmdk-parser/1.0.0";
export const HELICAL_STEP_OUT_HZ = 33.214354; // Pass 6 helicalRFT() default, 6 mT, 2.5 mPa.s

const FAMILY_ALIASES = [
  ["capsule", ["vibro impact capsule", "vibro-impact", "vibro impact", "vibroimpact", "capsule robot", "capsule"]],
  ["helical", ["helical microswimmer", "magnetic helix", "microswimmer", "micro swimmer", "helical", "helix", "corkscrew"]],
  ["shape-memory", ["shape memory alloy", "shape-memory", "shape memory", "shapememory", "sma wire", "sma"]],
  ["swarm", ["particle swarm", "microrobot swarm", "swarm"]],
  ["janus", ["janus particle", "catalytic motor", "catalytic", "janus"]],
  ["bubble", ["bubble propelled", "bubble-propelled", "bubble robot", "bubble"]],
  ["acoustic", ["acoustic microrobot", "ultrasonic", "ultrasound", "acoustic"]],
  ["gripper", ["micro gripper", "microgripper", "gripper"]],
  ["cilia", ["ciliary carpet", "artificial cilia", "ciliary", "cilia"]],
];

const ENVIRONMENTS = [
  ["colon", ["large intestine", "colonic", "colon"]],
  ["stomach", ["gastric fluid", "gastric", "stomach"]],
  ["blood", ["blood vessel", "intravascular", "vascular", "bloodstream", "blood"]],
  ["mucosa", ["mucosal", "mucus", "mucosa"]],
  ["water", ["microchannel", "channel", "aqueous", "water"]],
];

const FAULTS = [
  ["friction-jump", ["friction jump", "friction-jump", "friction change", "friction step"]],
  ["freeze", ["frozen", "freeze", "frame freeze"]],
  ["glare", ["glare", "specular"]],
  ["blur", ["motion blur", "blurry", "blur"]],
  ["occlusion", ["occluded", "occlusion", "occlude"]],
  ["noise", ["sensor noise", "noisy", "noise"]],
];

// unit -> [dimension, factor to SI]
const UNIT_TABLE = {
  nm: ["length", 1e-9], um: ["length", 1e-6], micron: ["length", 1e-6], microns: ["length", 1e-6],
  micrometre: ["length", 1e-6], micrometres: ["length", 1e-6], micrometer: ["length", 1e-6], micrometers: ["length", 1e-6],
  mm: ["length", 1e-3], millimetre: ["length", 1e-3], millimetres: ["length", 1e-3], cm: ["length", 1e-2], m: ["length", 1],
  hz: ["frequency", 1], khz: ["frequency", 1e3], mhz: ["frequency", 1e6],
  pa: ["pressure", 1], kpa: ["pressure", 1e3], mpa: ["pressure", 1e6], mmhg: ["pressure", 133.322387415],
  t: ["field", 1], mt: ["field", 1e-3], ut: ["field", 1e-6],
  s: ["time", 1], sec: ["time", 1], secs: ["time", 1], second: ["time", 1], seconds: ["time", 1], ms: ["time", 1e-3],
  "mm/s": ["speed", 1e-3], "um/s": ["speed", 1e-6], "m/s": ["speed", 1],
  mn: ["force", 1e-3], n: ["force", 1],
  "mpa.s": ["viscosity", 1e-3], cp: ["viscosity", 1e-3],
};

// Bounds in SI. Out-of-range values are clamped with a warning.
const BOUNDS = {
  length: [1e-9, 0.1, "m"],
  frequency: [0.001, 1e7, "Hz"],
  pressure: [0, 1e7, "Pa"],
  field: [0, 1, "T"],
  time: [0, 86400, "s"],
  speed: [0, 10, "m/s"],
  force: [0, 10, "N"],
  viscosity: [1e-4, 10, "Pa.s"],
  pH: [0, 14, ""],
};

const ORGAN_CM_SCALE = new Set(["colon", "stomach"]);

function normalise(text) {
  return String(text ?? "")
    .replace(/[µμ]/g, "u")
    .replace(/(\d),(\d)/g, "$1.$2")
    .replace(/,/g, " ")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function findPhrase(s, table) {
  let best = null;
  for (const [id, aliases] of table) {
    for (const a of aliases) {
      const re = new RegExp("(^|[^a-z0-9-])" + a.replace(/[.*+?^\x24{}()|[\]\\]/g, "\\$&") + "(?=$|[^a-z0-9])");
      const m = re.exec(s);
      if (m) {
        const at = m.index + m[1].length;
        if (!best || at < best.at || (at === best.at && a.length > best.len)) best = { id, raw: a, at, len: a.length };
      }
    }
  }
  return best;
}

const NUMBER_UNIT = /(-?\d+(?:\.\d+)?)\s*(mmhg|mpa\.s|mpa|kpa|pa|khz|mhz|hz|mt|ut|um\/s|mm\/s|m\/s|nm|um|microns?|micromet(?:re|er)s?|millimet(?:re|er)s?|mm|cm|mn|cp|secs?|seconds?|ms|s|t|n|m)(?![a-z0-9\/])/g;

function clampBound(dim, value, warnings, raw) {
  const b = BOUNDS[dim];
  if (!b) return value;
  if (value < b[0] || value > b[1]) {
    const c = Math.min(b[1], Math.max(b[0], value));
    warnings.push({ code: "clamped", severity: "warn",
      message: "\"" + raw + "\" is outside the supported " + dim + " range [" + b[0] + ", " + b[1] + "] " + b[2] + " (SI); clamped to " + c + " " + b[2] + "." });
    return c;
  }
  return value;
}

// dimension -> [parameter key, display unit (null = plain number), multiplier from SI]
const PARAM_FOR = {
  helical: { length: ["bodyLength", "um", 1e6], frequency: ["driveFrequency", "Hz", 1], field: ["fieldStrength", "mT", 1e3], viscosity: ["viscosity", "mPa.s", 1e3], speed: ["flowSpeed", "um/s", 1e6] },
  capsule: { length: ["bodyLength", "mm", 1e3], frequency: ["driveFrequency", "Hz", 1], force: ["driveForce", "mN", 1e3] },
  swarm: { length: ["particleDiameter", "um", 1e6], frequency: ["driveFrequency", "Hz", 1], field: ["fieldStrength", "mT", 1e3], viscosity: ["viscosity", "mPa.s", 1e3] },
  janus: { length: ["particleDiameter", "um", 1e6], viscosity: ["viscosity", "mPa.s", 1e3] },
  bubble: { length: ["bodyLength", "um", 1e6], frequency: ["bubbleRateHz", null, 1], viscosity: ["viscosity", "mPa.s", 1e3] },
  acoustic: { length: ["bodyLength", "um", 1e6], frequency: ["acousticFrequency", "Hz", 1], viscosity: ["viscosity", "mPa.s", 1e3] },
  gripper: { length: ["jawLength", "um", 1e6], field: ["actuationField", "mT", 1e3], force: ["gripForce", "mN", 1e3] },
  cilia: { length: ["ciliumLength", "um", 1e6], frequency: ["beatFrequency", "Hz", 1], field: ["fieldStrength", "mT", 1e3], viscosity: ["viscosity", "mPa.s", 1e3] },
  "shape-memory": { length: ["wireLength", "mm", 1e3], frequency: ["cycleFrequency", "Hz", 1] },
};

const round12 = (x) => (x === 0 ? 0 : Number(x.toPrecision(12)));

export function parseLabCommand(text) {
  const s = normalise(text);
  const warnings = [];
  const parsedTokens = [];
  let recognised = 0;

  const fam = findPhrase(s, FAMILY_ALIASES);
  const family = fam ? fam.id : null;
  if (fam) { parsedTokens.push({ kind: "family", value: fam.id, raw: fam.raw }); recognised++; }

  const env = findPhrase(s, ENVIRONMENTS);
  if (env) { parsedTokens.push({ kind: "environment", value: env.id, raw: env.raw }); recognised++; }

  const flt = findPhrase(s, FAULTS);
  let fault = null;
  if (flt) { fault = { type: flt.id, atSimTime_s: 0 }; parsedTokens.push({ kind: "fault", value: flt.id, raw: flt.raw }); recognised++; }

  let pH = null;
  const phm = /\bph\s*(?:=|of|:)?\s*(-?\d+(?:\.\d+)?)/.exec(s);
  if (phm) {
    pH = clampBound("pH", Number(phm[1]), warnings, phm[0]);
    parsedTokens.push({ kind: "pH", value: pH, raw: phm[0] }); recognised++;
  }

  const quantities = {};
  let lengthSI = null;
  const phSpan = phm ? [phm.index, phm.index + phm[0].length] : null;
  NUMBER_UNIT.lastIndex = 0;
  let m;
  while ((m = NUMBER_UNIT.exec(s)) !== null) {
    if (phSpan && m.index >= phSpan[0] && m.index < phSpan[1]) continue;
    const u = UNIT_TABLE[m[2]];
    if (!u) continue;
    const dim = u[0];
    const si = clampBound(dim, Number(m[1]) * u[1], warnings, m[0]);
    parsedTokens.push({ kind: dim, value: round12(si), unit: "SI", raw: m[0].trim() });
    recognised++;
    if (dim === "length") { if (lengthSI === null) lengthSI = si; }
    else if (!(dim in quantities)) quantities[dim] = si;
  }

  const config = defaultConfigFor(family ?? "helical");
  config.module = "Atlas";
  if (!family) {
    warnings.push({ code: "family-default", severity: "info", message: "No robot family recognised; defaulting to helical microswimmer." });
  }
  const famId = config.family;
  const map = PARAM_FOR[famId];

  if (lengthSI !== null && map.length) {
    const [key, unit, scale] = map.length;
    config.parameters[key] = { value: round12(lengthSI * scale), unit };
  }
  for (const [dim, si] of Object.entries(quantities)) {
    const spec = map[dim];
    if (!spec) {
      warnings.push({ code: "param-not-applicable", severity: "info", message: dim + " given but " + famId + " has no " + dim + " parameter; kept as metadata." });
      config.parameters["requested_" + dim + "_SI"] = round12(si);
      continue;
    }
    const [key, unit, scale] = spec;
    config.parameters[key] = unit ? { value: round12(si * scale), unit } : round12(si * scale);
  }
  if (quantities.time !== undefined) config.parameters.duration = { value: round12(quantities.time), unit: "s" };
  if (quantities.pressure !== undefined) config.environment = { ...config.environment, pressure_Pa: round12(quantities.pressure) };

  if (env) {
    const medium = env.id === "blood" ? "blood" : env.id === "mucosa" ? "mucosa" : env.id === "water" ? "water" : (config.environment.medium ?? "water");
    config.environment = { ...config.environment, organ: env.id, medium };
  }
  if (pH !== null) config.environment = { ...config.environment, pH };
  if (fault) config.faults = [{ atSimTime_s: 0, kind: fault.type }];

  /* ------------------------------------------------ sanity checker */
  const organ = env ? env.id : config.environment.organ;
  if (organ === "colon" && pH !== null && pH < 5.0) {
    warnings.push({ code: "ph-colon-acidic", severity: "warn",
      message: "pH " + pH + " matches gastric fluid (pH 1.5–3.5); human colon is typically pH 5.5–7.5 — applying requested pH as a mucosal boundary-layer preset." });
    config.environment.pHPreset = "mucosal boundary-layer";
  }
  if (organ === "stomach" && pH !== null && pH > 5.0) {
    warnings.push({ code: "ph-stomach-neutral", severity: "info",
      message: "pH " + pH + " is above typical fasting gastric pH (1.5–3.5); plausible after a meal, but check the intended state." });
  }

  let sizeM = lengthSI;
  if (sizeM === null && map.length) {
    const d = config.parameters[map.length[0]];
    if (d && typeof d === "object") sizeM = d.value * ({ um: 1e-6, mm: 1e-3, m: 1 }[d.unit] ?? 1);
  }
  if (sizeM !== null && sizeM < 50e-6 && ORGAN_CM_SCALE.has(organ)) {
    const ratio = Math.round(0.05 / sizeM);
    warnings.push({ code: "scale-gap", severity: "warn",
      message: "A " + round12(sizeM * 1e6) + " µm robot inside the " + organ + " (cm-scale, ~5 cm diameter) spans a ~" + ratio + "× scale gap (colon diameter ~5 cm divided by robot size); recommend the micro-zoom boundary-layer viewport rather than the whole-organ view." });
    config.parameters.viewport = "micro-zoom boundary-layer";
  }

  if (famId === "helical" && quantities.frequency !== undefined && quantities.frequency > HELICAL_STEP_OUT_HZ) {
    warnings.push({ code: "helical-step-out", severity: "warn",
      message: "Above step-out frequency (~33.2 Hz); swimmer enters asynchronous wobble regime." });
  }
  if (famId === "capsule" && sizeM !== null && sizeM < 1e-3) {
    warnings.push({ code: "capsule-scale", severity: "info", message: "Capsule robots are typically 10–30 mm; a sub-mm capsule is outside the usual prototype range." });
  }

  const extra = recognised - (fam ? 1 : 0);
  const confidence = Math.min(1, round12((fam ? 0.5 : 0) + 0.125 * Math.max(0, extra)));
  return { config, fault, warnings, parsedTokens, confidence };
}

export const KNOWN_FAMILIES = FAMILIES;
export { getFamily };

/**
 * Bridge v2 helper: turn a parse result into the messages a shell sends to tools.
 * Returns plain envelopes; the shell passes them through bridge.js createShellBridge.
 */
export function commandToBridgeMessages(result) {
  const out = [{ studio: 2, kind: "atlas.apply", payload: { config: result.config, fault: result.fault } }];
  for (const w of result.warnings) out.push({ studio: 2, kind: "a11y.summary", payload: { kind: "status", text: w.message.slice(0, 300), priority: "polite" } });
  return out;
}
