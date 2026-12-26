/*!
 * MicroMotion units.mjs — Lab / SI / Clinical display unit engine + POSIX export lock
 * Pass 8, 26 December 2026.
 *
 * Values are stored in SI (vault.js canonical units): m, m/s, N, Pa, T, Hz.
 * The unit system is a VIEW preference only (Pass 4 §4.4): switching it never
 * changes a saved config or its configHash.
 *
 *            lab      si       clinical
 *   length   µm       m        mm
 *   speed    mm/s     m/s      cm/min
 *   force    mN       N        gf
 *   pressure kPa      Pa       mmHg
 *   field    mT       T        mT
 *   frequency Hz      rad/s    Hz
 *
 * Factors match vault.js UNITS exactly (gf = 9.80665e-3 N, mmHg = 133.322387415 Pa).
 */

export const UNITS_VERSION = "units/1.0.0";
export const SYSTEMS = Object.freeze(["lab", "si", "clinical"]);
export const QUANTITIES = Object.freeze(["length", "speed", "force", "pressure", "field", "frequency"]);

// factor: multiply SI value by factor to get the display value. offset handled for nothing here.
const TABLE = {
  length:    { siUnit: "m",   lab: ["µm", 1e6],        si: ["m", 1],     clinical: ["mm", 1e3] },
  speed:     { siUnit: "m/s", lab: ["mm/s", 1e3],      si: ["m/s", 1],   clinical: ["cm/min", 6000] },
  force:     { siUnit: "N",   lab: ["mN", 1e3],        si: ["N", 1],     clinical: ["gf", 1 / 9.80665e-3] },
  pressure:  { siUnit: "Pa",  lab: ["kPa", 1e-3],      si: ["Pa", 1],    clinical: ["mmHg", 1 / 133.322387415] },
  field:     { siUnit: "T",   lab: ["mT", 1e3],        si: ["T", 1],     clinical: ["mT", 1e3] },
  frequency: { siUnit: "Hz",  lab: ["Hz", 1],          si: ["rad/s", 2 * Math.PI], clinical: ["Hz", 1] },
};

const ALIAS = { velocity: "speed", stiffness: "pressure", "magnetic field": "field", magnetic: "field", modulus: "pressure" };

export function canonicalQuantity(quantity) {
  const q = ALIAS[quantity] ?? quantity;
  if (!QUANTITIES.includes(q)) throw new RangeError("unknown quantity " + String(quantity));
  return q;
}

function checkSystem(system) {
  if (!SYSTEMS.includes(system)) throw new RangeError("unknown unit system " + String(system));
}

function finite(x) {
  if (typeof x !== "number" || !Number.isFinite(x)) throw new TypeError("value must be a finite number");
}

export function displayUnit(quantity, system) {
  checkSystem(system);
  return TABLE[canonicalQuantity(quantity)][system][0];
}

export function siUnit(quantity) {
  return TABLE[canonicalQuantity(quantity)].siUnit;
}

/** SI -> display system. */
export function fromSI(valueSI, quantity, system) {
  finite(valueSI); checkSystem(system);
  return valueSI * TABLE[canonicalQuantity(quantity)][system][1];
}

/** Display system -> SI. */
export function toSI(value, quantity, system) {
  finite(value); checkSystem(system);
  return value / TABLE[canonicalQuantity(quantity)][system][1];
}

/** Convert a displayed value between two systems. */
export function convert(value, quantity, fromSystem, toSystem) {
  return fromSI(toSI(value, quantity, fromSystem), quantity, toSystem);
}

/**
 * Localised display string with unit, e.g. "5 µm". Uses Intl.NumberFormat, so
 * de-DE renders "1,5". Never use this output in CSV/JSON exports.
 */
export function formatDisplay(valueSI, quantity, system = "lab", locale = "en-GB", options = {}) {
  const v = fromSI(valueSI, quantity, system);
  const fmt = new Intl.NumberFormat(locale, { maximumSignificantDigits: options.significantDigits ?? 6, useGrouping: options.useGrouping ?? false });
  return fmt.format(v) + (options.unit === false ? "" : " " + displayUnit(quantity, system));
}

/**
 * Export formatter: always "." decimal separator, no grouping, no locale.
 * Input is the SI value; returns the SI value as a POSIX string (round-trip safe at 12 significant digits).
 */
export function formatExportPOSIX(valueSI, options = {}) {
  finite(valueSI);
  if (valueSI === 0) return "0";
  const digits = options.significantDigits ?? 12;
  let s = Number(valueSI.toPrecision(digits)).toString();
  if (s.includes("e")) {
    // expand exponent form so CSV readers never see locale-dependent formatting
    const [mant, exp] = s.split("e");
    const neg = mant.startsWith("-");
    const m = neg ? mant.slice(1) : mant;
    const [ip, fp = ""] = m.split(".");
    const all = ip + fp;
    const point = ip.length + Number(exp);
    if (point <= 0) s = "0." + "0".repeat(-point) + all;
    else if (point >= all.length) s = all + "0".repeat(point - all.length);
    else s = all.slice(0, point) + "." + all.slice(point);
    if (neg) s = "-" + s;
  }
  return s;
}

/** CSV row of SI values, POSIX decimals, comma separated. */
export function toCSVRow(valuesSI) {
  return valuesSI.map((v) => formatExportPOSIX(v)).join(",");
}

/**
 * Bridge v2 wiring. The shell broadcasts units.set { unitSystem, locale } (bridge.js setUnits).
 * createUnitView keeps the current preference and formats values for the UI.
 */
export function createUnitView(initial = {}) {
  let system = SYSTEMS.includes(initial.unitSystem) ? initial.unitSystem : "lab";
  let locale = typeof initial.locale === "string" && initial.locale ? initial.locale : "en-GB";
  return {
    get system() { return system; },
    get locale() { return locale; },
    /** Accepts a bridge v2 envelope or a bare payload. Returns true if applied. */
    applyBridgeMessage(msg) {
      const p = msg && msg.payload && typeof msg.payload === "object" ? msg.payload : msg;
      if (!p || typeof p !== "object") return false;
      if (msg && msg.kind && msg.kind !== "units.set" && msg.kind !== "prefs.set") return false;
      let changed = false;
      if (SYSTEMS.includes(p.unitSystem)) { system = p.unitSystem; changed = true; }
      if (typeof p.locale === "string" && p.locale) { locale = p.locale; changed = true; }
      return changed;
    },
    format(valueSI, quantity, options) { return formatDisplay(valueSI, quantity, system, locale, options); },
  };
}
