/*!
 * MicroMotion vault.js — parent-shell IndexedDB Trial Vault (Pass 5, 26 December 2026)
 *
 * ES module loaded by the shell (same origin as the site). Tool iframes are sandboxed
 * srcdoc frames with an opaque origin and cannot use IndexedDB, so they ask the shell
 * through bridge.js (protocol 2) and only the shell touches storage.
 *
 * Implements Pass 2 §1.1–1.4 and Pass 3 §3.1:
 *   - LabConfig canonical JSON (SI normalisation + RFC 8785 key ordering) and SHA-256 configHash
 *   - saveTrial, getTrial, listTrials, deleteTrial, diffTrials
 *   - exportTrialMarkdown, exportTrialJSON
 *   - #trial=1d.<base64url> / 1u.<base64url> share links with a decompression size cap
 *
 * Zero dependencies. Works in browsers and in Node >= 18 (Web Crypto, CompressionStream).
 * Pass { indexedDB } to openVault for tests or non-browser hosts.
 */

export const DB_NAME = "micromotion-vault";
export const DB_VERSION = 1;
export const CONFIG_SCHEMA = "micromotion.labconfig/1";
export const TRIAL_SCHEMA = "micromotion.trial/1";
export const SHARE_MAX_DECODED_BYTES = 256 * 1024;   // decompressed payload cap (zip-bomb guard)
export const SHARE_MAX_ENCODED_CHARS = 64 * 1024;    // fragment length cap before decoding
export const MAX_BUNDLE_BYTES = 1024 * 1024;         // metadata bundle cap (Pass 2 §3.2)

export const MODULES = ["Live", "Capsule", "Swarm", "Nano", "Tracker", "Bench", "Design", "Jig", "Challenge",
  "Study", "Data", "Feed", "Research", "Archive", "Logger", "Actuator", "Stiffness", "Runbook", "Atlas", "Lab3D", "Workbench", "SwarmBench", "ForecastBench", "DesignBench", "ComponentBench", "SolverBench", "ParticleBench"];
export const FAMILIES = ["helical", "capsule", "swarm", "janus", "bubble", "acoustic", "gripper", "cilia", "shape-memory"];

/* ------------------------------------------------------------------ units -> SI */

/** Multiplicative factor to the SI base unit, plus the dimension it belongs to. */
export const UNITS = {
  m: { si: "m", dim: "length", f: 1 }, mm: { si: "m", dim: "length", f: 1e-3 },
  um: { si: "m", dim: "length", f: 1e-6 }, "µm": { si: "m", dim: "length", f: 1e-6 }, nm: { si: "m", dim: "length", f: 1e-9 },
  s: { si: "s", dim: "time", f: 1 }, ms: { si: "s", dim: "time", f: 1e-3 },
  Hz: { si: "Hz", dim: "frequency", f: 1 }, "rad/s": { si: "Hz", dim: "frequency", f: 1 / (2 * Math.PI) },
  "m/s": { si: "m/s", dim: "speed", f: 1 }, "mm/s": { si: "m/s", dim: "speed", f: 1e-3 },
  "um/s": { si: "m/s", dim: "speed", f: 1e-6 }, "µm/s": { si: "m/s", dim: "speed", f: 1e-6 },
  "cm/min": { si: "m/s", dim: "speed", f: 0.01 / 60 },
  N: { si: "N", dim: "force", f: 1 }, mN: { si: "N", dim: "force", f: 1e-3 }, gf: { si: "N", dim: "force", f: 9.80665e-3 },
  Pa: { si: "Pa", dim: "pressure", f: 1 }, kPa: { si: "Pa", dim: "pressure", f: 1e3 }, mmHg: { si: "Pa", dim: "pressure", f: 133.322387415 },
  "Pa.s": { si: "Pa.s", dim: "viscosity", f: 1 }, "mPa.s": { si: "Pa.s", dim: "viscosity", f: 1e-3 },
  T: { si: "T", dim: "field", f: 1 }, mT: { si: "T", dim: "field", f: 1e-3 },
  V: { si: "V", dim: "voltage", f: 1 }, mV: { si: "V", dim: "voltage", f: 1e-3 },
  A: { si: "A", dim: "current", f: 1 }, mA: { si: "A", dim: "current", f: 1e-3 },
  degC: { si: "degC", dim: "temperature", f: 1 },
  "N/m": { si: "N/m", dim: "stiffness", f: 1 },
  "1": { si: "1", dim: "dimensionless", f: 1 }
};

export class VaultError extends Error {
  constructor(code, message) { super(message); this.name = "VaultError"; this.code = code; }
}

function isPlainObject(o) {
  if (o === null || typeof o !== "object" || Array.isArray(o)) return false;
  const p = Object.getPrototypeOf(o);
  return p === Object.prototype || p === null;
}

function assertSafe(o, depth = 0) {
  if (depth > 16) throw new VaultError("too-deep", "Structure deeper than 16 levels");
  if (o === null || typeof o !== "object") return;
  for (const k of Object.keys(o)) {
    if (k === "__proto__" || k === "constructor" || k === "prototype") throw new VaultError("dangerous-key", "Forbidden key " + k);
    assertSafe(o[k], depth + 1);
  }
  if (Object.prototype.hasOwnProperty.call(o, "__proto__")) throw new VaultError("dangerous-key", "Forbidden key __proto__");
}

const isQuantity = (v) => isPlainObject(v) && typeof v.value === "number" && typeof v.unit === "string";

/** Round to 12 significant digits to absorb binary noise from unit conversion (5e-6 stays 5e-6). */
function clean(x) {
  if (x === 0) return 0;
  return Number(x.toPrecision(12));
}

export function normalizeQuantity(q) {
  if (!isQuantity(q)) throw new VaultError("bad-quantity", "Quantity must be { value, unit }");
  if (!Number.isFinite(q.value)) throw new VaultError("non-finite", "Non-finite quantity value");
  const u = UNITS[q.unit];
  if (!u) throw new VaultError("unknown-unit", "Unknown unit " + q.unit);
  // Display units are deliberately excluded: they are a view preference (Pass 4 §4.4), so the same
  // physical quantity entered as 5 um or 0.005 mm yields one canonical form and one configHash.
  const out = { value: clean(q.value * u.f), unit: u.si };
  if (q.frequencyKind === "angular" || q.frequencyKind === "cyclic") out.frequencyKind = q.frequencyKind;
  return out;
}

function normalizeDeep(v) {
  if (typeof v === "number") {
    if (!Number.isFinite(v)) throw new VaultError("non-finite", "Non-finite number in config");
    return v === 0 ? 0 : v;
  }
  if (Array.isArray(v)) return v.map(normalizeDeep);
  if (isQuantity(v)) return normalizeQuantity(v);
  if (isPlainObject(v)) {
    const o = {};
    for (const k of Object.keys(v)) if (v[k] !== undefined) o[k] = normalizeDeep(v[k]);
    return o;
  }
  return v;
}

/* ------------------------------------------------------------------ LabConfig */

export function validateLabConfig(cfg) {
  const errors = [];
  if (!isPlainObject(cfg)) return ["config must be an object"];
  if (cfg.schema !== CONFIG_SCHEMA) errors.push("schema must be " + CONFIG_SCHEMA);
  if (!MODULES.includes(cfg.module)) errors.push("unknown module " + String(cfg.module));
  if (cfg.family !== undefined && !FAMILIES.includes(cfg.family)) errors.push("unknown family " + String(cfg.family));
  if (!isPlainObject(cfg.parameters)) errors.push("parameters must be an object");
  else for (const [k, v] of Object.entries(cfg.parameters)) {
    const ok = isQuantity(v) || typeof v === "string" || typeof v === "boolean" || (typeof v === "number" && Number.isFinite(v));
    if (!ok) errors.push("parameter " + k + " must be a Quantity, finite number, string or boolean");
    if (isQuantity(v) && !UNITS[v.unit]) errors.push("parameter " + k + " has unknown unit " + v.unit);
    if (typeof v === "string" && v.length > 500) errors.push("parameter " + k + " string too long");
  }
  if (cfg.environment !== undefined && !isPlainObject(cfg.environment)) errors.push("environment must be an object");
  if (cfg.solver !== undefined) {
    if (!isPlainObject(cfg.solver)) errors.push("solver must be an object");
    else if (cfg.solver.stepRateHz !== undefined && !(Number.isFinite(cfg.solver.stepRateHz) && cfg.solver.stepRateHz > 0)) errors.push("solver.stepRateHz must be positive");
  }
  if (cfg.seed !== undefined) {
    if (!isPlainObject(cfg.seed) || !Number.isInteger(cfg.seed.value) || cfg.seed.value < 0 || cfg.seed.value > 0xffffffff) errors.push("seed.value must be a uint32");
  }
  if (cfg.faults !== undefined) {
    if (!Array.isArray(cfg.faults) || cfg.faults.length > 1000) errors.push("faults must be an array (<= 1000)");
    else cfg.faults.forEach((f, i) => { if (!isPlainObject(f) || !Number.isFinite(f.atSimTime_s) || typeof f.kind !== "string") errors.push("fault " + i + " invalid"); });
  }
  try { assertSafe(cfg); } catch (e) { errors.push(e.message); }
  return errors;
}

/** Fill defaults so equivalent configs hash identically. */
export function withDefaults(cfg) {
  const c = structuredClone(cfg);
  if (c.environment === undefined) c.environment = { medium: "water" };
  if (c.faults === undefined) c.faults = [];
  if (c.seed === undefined) c.seed = { algorithm: "xoshiro128**", value: 8388 };
  return c;
}

/** RFC 8785 (JCS) serialisation: sorted keys by UTF-16 code units, ES number formatting, no whitespace. */
export function canonicalize(value) {
  if (value === null) return "null";
  const t = typeof value;
  if (t === "number") {
    if (!Number.isFinite(value)) throw new VaultError("non-finite", "Cannot canonicalise non-finite number");
    return JSON.stringify(value);
  }
  if (t === "boolean" || t === "string") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map((v) => canonicalize(v === undefined ? null : v)).join(",") + "]";
  if (t === "object") {
    const keys = Object.keys(value).filter((k) => value[k] !== undefined).sort();
    return "{" + keys.map((k) => JSON.stringify(k) + ":" + canonicalize(value[k])).join(",") + "}";
  }
  throw new VaultError("unsupported-type", "Cannot canonicalise " + t);
}

/** Canonical, SI-normalised LabConfig object (what gets hashed and shared). */
export function canonicalConfig(cfg) {
  const errors = validateLabConfig(cfg);
  if (errors.length) throw new VaultError("invalid-config", errors.join("; "));
  return normalizeDeep(withDefaults(cfg));
}

export function canonicalConfigJSON(cfg) {
  return canonicalize(canonicalConfig(cfg));
}

export async function sha256Hex(input) {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function configHash(cfg) {
  return "sha256:" + (await sha256Hex(canonicalConfigJSON(cfg)));
}

/* ------------------------------------------------------------------ IDs */

const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export function ulid(now = Date.now()) {
  let t = now, time = "";
  for (let i = 0; i < 10; i++) { time = CROCKFORD[t % 32] + time; t = Math.floor(t / 32); }
  const rnd = new Uint8Array(16);
  crypto.getRandomValues(rnd);
  let r = "";
  for (let i = 0; i < 16; i++) r += CROCKFORD[rnd[i] % 32];
  return time + r;
}

/* ------------------------------------------------------------------ IndexedDB */

function req(r) {
  return new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
}
function txDone(tx) {
  return new Promise((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error || new Error("aborted")); });
}

export async function openVault(options = {}) {
  const idb = options.indexedDB || (typeof indexedDB !== "undefined" ? indexedDB : null);
  if (!idb) throw new VaultError("no-indexeddb", "IndexedDB is not available in this context");
  const db = await new Promise((resolve, reject) => {
    const r = idb.open(options.name || DB_NAME, DB_VERSION);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains("trials")) {
        const s = d.createObjectStore("trials", { keyPath: "trialId" });
        s.createIndex("by_module", "module");
        s.createIndex("by_config", "configHash");
        s.createIndex("by_parent", "lineage.parentTrialId");
        s.createIndex("by_created", "createdAt");
        s.createIndex("by_experiment", "experimentId");
      }
      if (!d.objectStoreNames.contains("configs")) d.createObjectStore("configs", { keyPath: "configHash" });
      if (!d.objectStoreNames.contains("series")) {
        const s = d.createObjectStore("series", { keyPath: ["trialId", "channel", "chunk"] });
        s.createIndex("by_trial", "trialId");
      }
      if (!d.objectStoreNames.contains("blobs")) { const s = d.createObjectStore("blobs", { keyPath: "blobHash" }); s.createIndex("by_trial", "trialId"); }
      if (!d.objectStoreNames.contains("events")) { const s = d.createObjectStore("events", { keyPath: ["trialId", "seq"] }); s.createIndex("by_trial", "trialId"); }
      if (!d.objectStoreNames.contains("feedCache")) { const s = d.createObjectStore("feedCache", { keyPath: "topic" }); s.createIndex("by_stamp", "stamp"); }
      if (!d.objectStoreNames.contains("outbox")) { const s = d.createObjectStore("outbox", { keyPath: "id" }); s.createIndex("by_state", "state"); }
      if (!d.objectStoreNames.contains("meta")) d.createObjectStore("meta", { keyPath: "key" });
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  return createVault(db, options);
}

function createVault(db, options) {
  const now = options.now || (() => new Date());

  async function getMeta(key) {
    const tx = db.transaction("meta", "readonly");
    const row = await req(tx.objectStore("meta").get(key));
    return row ? row.value : undefined;
  }
  async function setMeta(key, value) {
    const tx = db.transaction("meta", "readwrite");
    tx.objectStore("meta").put({ key, value });
    await txDone(tx);
  }

  /**
   * Save a trial.
   * input: { config, state?, title?, notes?, experimentId?, parentTrialId?, derivedBy?, provenance?,
   *          reopenFidelity?, build?, channels?, series?: [{ channel, chunk, data }], events?, legacy? }
   * If parentTrialId is given, lineage is computed (revision = parent + 1, changedKeys from diff).
   */
  async function saveTrial(input) {
    if (!isPlainObject(input)) throw new VaultError("bad-input", "saveTrial expects an object");
    const canonical = canonicalConfig(input.config);
    const hash = "sha256:" + (await sha256Hex(canonicalize(canonical)));
    const trialId = input.trialId && /^[0-9A-HJKMNP-TV-Z]{26}$/.test(input.trialId) ? input.trialId : ulid(now().getTime());

    let lineage = { parentTrialId: null, rootTrialId: trialId, revision: 1, derivedBy: input.derivedBy || "manual", changedKeys: [] };
    if (input.parentTrialId) {
      const parent = await getTrial(input.parentTrialId);
      if (!parent) throw new VaultError("missing-parent", "Parent trial not found");
      const d = diffConfigs(parent.config, canonical);
      lineage = {
        parentTrialId: parent.trialId,
        rootTrialId: parent.lineage.rootTrialId,
        revision: parent.lineage.revision + 1,
        derivedBy: input.derivedBy || "reopen-edit",
        changedKeys: d.filter((r) => r.change !== "unchanged").map((r) => r.key)
      };
    }

    const bundle = {
      schema: TRIAL_SCHEMA,
      trialId,
      experimentId: input.experimentId || trialId,
      title: String(input.title || "").slice(0, 200),
      notes: String(input.notes || "").slice(0, 20000),
      createdAt: now().toISOString(),
      module: canonical.module,
      build: Object.assign({ appVersion: "dev", threeRevision: "", bridgeProtocol: 2 }, input.build || {}),
      configHash: hash,
      config: canonical,
      lineage,
      provenance: Object.assign({ dataKind: "simulation" }, input.provenance || {}),
      reopenFidelity: input.reopenFidelity || "full",
      state: input.state === undefined ? null : input.state,
      channels: input.channels || [],
      verification: input.verification,
      legacy: input.legacy
    };
    assertSafe(bundle);
    const seriesHashes = {};
    for (const s of input.series || []) {
      const buf = s.data instanceof ArrayBuffer ? s.data : ArrayBuffer.isView(s.data) ? s.data.buffer.slice(s.data.byteOffset, s.data.byteOffset + s.data.byteLength) : null;
      if (!buf) throw new VaultError("bad-series", "Series data must be a typed array or ArrayBuffer");
      seriesHashes[s.channel + "#" + (s.chunk || 0)] = "sha256:" + (await sha256Hex(new Uint8Array(buf)));
    }
    const { integrity, ...forHash } = bundle;
    bundle.integrity = { bundleHash: "sha256:" + (await sha256Hex(canonicalize(JSON.parse(JSON.stringify(forHash))))), seriesHashes };
    if (JSON.stringify(bundle).length > MAX_BUNDLE_BYTES) throw new VaultError("too-large", "Bundle metadata exceeds 1 MB");

    const tx = db.transaction(["trials", "configs", "series", "events"], "readwrite");
    tx.objectStore("configs").put({ configHash: hash, canonical: canonicalize(canonical), config: canonical });
    tx.objectStore("trials").put(bundle);
    for (const s of input.series || []) tx.objectStore("series").put({ trialId, channel: s.channel, chunk: s.chunk || 0, data: s.data, dtype: s.dtype || "f64" });
    (input.events || []).forEach((ev, i) => tx.objectStore("events").put(Object.assign({ trialId, seq: i }, ev)));
    try { await txDone(tx); }
    catch (e) {
      if (e && e.name === "QuotaExceededError") throw new VaultError("quota", "Storage full: the trial is kept in memory; export it");
      throw e;
    }
    if ((await getMeta("persistRequested")) !== true && typeof navigator !== "undefined" && navigator.storage && navigator.storage.persist) {
      setMeta("persistRequested", true).catch(() => {});
      navigator.storage.persist().then((granted) => setMeta("persistent", granted)).catch(() => {});
    }
    return { trialId, configHash: hash, bundle };
  }

  async function getTrial(trialId, opts = {}) {
    const tx = db.transaction(opts.includeSeries ? ["trials", "series"] : ["trials"], "readonly");
    const bundle = await req(tx.objectStore("trials").get(trialId));
    if (!bundle) return null;
    if (opts.includeSeries) bundle.series = await req(tx.objectStore("series").index("by_trial").getAll(trialId));
    return bundle;
  }

  /** List trial summaries, newest first. filter: { module?, experimentId?, configHash?, limit?, offset? } */
  async function listTrials(filter = {}) {
    const tx = db.transaction("trials", "readonly");
    const store = tx.objectStore("trials");
    let rows;
    if (filter.module) rows = await req(store.index("by_module").getAll(filter.module));
    else if (filter.experimentId) rows = await req(store.index("by_experiment").getAll(filter.experimentId));
    else if (filter.configHash) rows = await req(store.index("by_config").getAll(filter.configHash));
    else rows = await req(store.getAll());
    rows.sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : a.trialId < b.trialId ? 1 : -1));
    const offset = filter.offset || 0;
    const limit = filter.limit || 200;
    return rows.slice(offset, offset + limit).map((b) => ({
      trialId: b.trialId, module: b.module, bench: ['DesignBench','ComponentBench'].includes(b.module)?b.state?.settings:null, title: b.title, notes: b.notes.slice(0,350), createdAt: b.createdAt, configHash: b.configHash,
      experimentId: b.experimentId, revision: b.lineage.revision, parentTrialId: b.lineage.parentTrialId,
      dataKind: b.provenance.dataKind, reopenFidelity: b.reopenFidelity
    }));
  }

  // Editing descriptive text must never turn a derived trial into a new root
  // or discard the original acquisition time and channel metadata.
  async function editTrial(original, { title, notes }) {
    if (typeof title !== "string" || !title.trim() || title.length > 200 ||
        typeof notes !== "string" || notes.length > 20000)
      throw new VaultError("bad-input", "Check the title and notes length.");
    const { integrity, series, ...previous } = original;
    const fingerprint = async data => "sha256:" + (await sha256Hex(canonicalize(JSON.parse(JSON.stringify(data)))));
    if (!integrity || await fingerprint(previous) !== integrity.bundleHash)
      throw new VaultError("integrity", "Trial changed. Reload before editing.");
    const updated = { ...previous, title: title.trim(), notes };
    const next = { ...updated, integrity: { ...integrity, bundleHash: await fingerprint(updated) } };
    if (JSON.stringify(next).length > MAX_BUNDLE_BYTES)
      throw new VaultError("too-large", "Bundle metadata exceeds 1 MB");
    // Do the async digest work before starting the transaction, then compare
    // and apply inside one write transaction to prevent a stale overwrite.
    const tx = db.transaction("trials", "readwrite");
    const store = tx.objectStore("trials");
    const latest = await req(store.get(original.trialId));
    if (!latest || latest.integrity.bundleHash !== integrity.bundleHash)
      throw new VaultError("conflict", "Trial changed or was removed. Reopen it before saving.");
    store.put(next);
    await txDone(tx);
  }

  async function deleteTrial(trialId) {
    const tx = db.transaction(["trials", "series", "events"], "readwrite");
    tx.objectStore("trials").delete(trialId);
    for (const storeName of ["series", "events"]) {
      const idx = tx.objectStore(storeName).index("by_trial");
      const keys = await req(idx.getAllKeys(trialId));
      for (const k of keys) tx.objectStore(storeName).delete(k);
    }
    await txDone(tx);
    return { ok: true };
  }

  async function diffTrials(idA, idB) {
    const [a, b] = await Promise.all([getTrial(idA), getTrial(idB)]);
    if (!a || !b) throw new VaultError("not-found", "Both trials must exist");
    const rows = diffConfigs(a.config, b.config);
    return {
      a: { trialId: a.trialId, configHash: a.configHash },
      b: { trialId: b.trialId, configHash: b.configHash },
      sameConfig: a.configHash === b.configHash,
      rows,
      changed: rows.filter((r) => r.change !== "unchanged")
    };
  }

  async function verifyIntegrity(trialId) {
    const b = await getTrial(trialId);
    if (!b) return { ok: false, reason: "not-found" };
    const recomputedConfig = "sha256:" + (await sha256Hex(canonicalize(b.config)));
    const { integrity, ...rest } = b;
    delete rest.series;
    const recomputedBundle = "sha256:" + (await sha256Hex(canonicalize(JSON.parse(JSON.stringify(rest)))));
    return { ok: recomputedConfig === b.configHash && recomputedBundle === integrity.bundleHash, configOk: recomputedConfig === b.configHash, bundleOk: recomputedBundle === integrity.bundleHash };
  }

  async function exportTrialJSON(trialId) {
    const b = await getTrial(trialId, { includeSeries: true });
    if (!b) throw new VaultError("not-found", "Trial not found");
    const series = (b.series || []).map((s) => ({ channel: s.channel, chunk: s.chunk, dtype: s.dtype, data: Array.from(s.data instanceof ArrayBuffer ? new Float64Array(s.data) : s.data) }));
    const out = Object.assign({}, b, { series });
    return JSON.stringify(out, null, 2);
  }

  async function exportTrialMarkdown(trialId) {
    const b = await getTrial(trialId);
    if (!b) throw new VaultError("not-found", "Trial not found");
    return trialToMarkdown(b);
  }

  return { db, saveTrial, editTrial, getTrial, listTrials, deleteTrial, diffTrials, verifyIntegrity, exportTrialJSON, exportTrialMarkdown, getMeta, setMeta, close: () => db.close() };
}

/* ------------------------------------------------------------------ diff */

function flatten(obj, prefix = "", out = {}) {
  if (isPlainObject(obj)) {
    if (isQuantity(obj)) { out[prefix] = obj; return out; }
    const keys = Object.keys(obj);
    if (!keys.length && prefix) out[prefix] = {};
    for (const k of keys) flatten(obj[k], prefix ? prefix + "." + k : k, out);
  } else if (Array.isArray(obj)) {
    if (!obj.length && prefix) out[prefix] = [];
    obj.forEach((v, i) => flatten(v, prefix + "[" + i + "]", out));
  } else out[prefix] = obj;
  return out;
}

function numericValue(v) {
  if (typeof v === "number") return v;
  if (isQuantity(v)) return v.value;
  return null;
}

/** Parameter-level diff of two LabConfigs (canonicalised first). */
export function diffConfigs(cfgA, cfgB) {
  const a = flatten(canonicalConfig(cfgA));
  const b = flatten(canonicalConfig(cfgB));
  const keys = Array.from(new Set([...Object.keys(a), ...Object.keys(b)])).sort();
  return keys.map((key) => {
    const va = a[key], vb = b[key];
    const hasA = key in a, hasB = key in b;
    let change = "unchanged";
    if (!hasA) change = "added";
    else if (!hasB) change = "removed";
    else if (canonicalize(va) !== canonicalize(vb)) change = "changed";
    const na = numericValue(va), nb = numericValue(vb);
    const delta = change === "changed" && na !== null && nb !== null ? clean(nb - na) : null;
    const deltaPct = delta !== null && na !== 0 ? clean((delta / Math.abs(na)) * 100) : null;
    const unit = isQuantity(va) ? va.unit : isQuantity(vb) ? vb.unit : undefined;
    return { key, a: hasA ? va : undefined, b: hasB ? vb : undefined, change, delta, deltaPct, unit };
  });
}

/* ------------------------------------------------------------------ markdown */

function fmt(v) {
  if (v === undefined) return "";
  if (isQuantity(v)) return String(v.value) + " " + (v.unit === "m" && v.displayUnit ? "(" + v.displayUnit + ")" : v.unit);
  if (typeof v === "object") return "'" + JSON.stringify(v).replace(/\|/g, "\\|") + "'";
  return String(v).replace(/\|/g, "\\|").replace(/\n/g, " ");
}

export function trialToMarkdown(b) {
  const c = b.config;
  const L = [];
  L.push("# " + (b.title || (b.module + " trial")));
  L.push("");
  L.push("| Field | Value |");
  L.push("|---|---|");
  L.push("| Trial ID | " + b.trialId + " |");
  L.push("| Module | " + b.module + (c.family ? " (" + c.family + ")" : "") + " |");
  L.push("| Created | " + b.createdAt + " |");
  L.push("| Config hash | " + b.configHash + " |");
  L.push("| Seed | " + (c.seed ? c.seed.algorithm + " " + c.seed.value : "") + " |");
  L.push("| Solver | " + (c.solver ? [c.solver.name, c.solver.version, c.solver.integrator, c.solver.stepRateHz ? c.solver.stepRateHz + " Hz" : ""].filter(Boolean).join(", ") : "") + " |");
  L.push("| Data kind | " + b.provenance.dataKind + " |");
  L.push("| Reopen fidelity | " + b.reopenFidelity + " |");
  L.push("| Lineage | revision " + b.lineage.revision + (b.lineage.parentTrialId ? ", parent " + b.lineage.parentTrialId : ", root") + (b.lineage.changedKeys.length ? ", changed: " + b.lineage.changedKeys.join(", ") : "") + " |");
  L.push("");
  L.push("## Configuration (canonical SI)");
  L.push("");
  L.push("| Key | Value |");
  L.push("|---|---|");
  const flat = flatten(c);
  for (const k of Object.keys(flat).sort()) L.push("| " + k + " | " + fmt(flat[k]) + " |");
  if (b.notes) { L.push(""); L.push("## Notes"); L.push(""); L.push(b.notes); }
  if (Array.isArray(b.verification) && b.verification.length) {
    L.push(""); L.push("## Verification"); L.push("");
    for (const v of b.verification) L.push("- Test " + v.test + ": " + (v.pass ? "pass" : "fail"));
  }
  L.push("");
  L.push("---");
  L.push("Simplified educational prototype — not validated against lab hardware. Generated by MicroMotion Robotics Lab " + (b.build && b.build.appVersion ? b.build.appVersion : "") + ".");
  L.push("");
  return L.join("\n");
}

/* ------------------------------------------------------------------ share links */

function b64urlEncode(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function b64urlDecode(str) {
  if (!/^[A-Za-z0-9_-]*$/.test(str)) throw new VaultError("bad-base64url", "Invalid base64url");
  const s = atob(str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

async function deflateRaw(bytes) {
  if (typeof CompressionStream === "undefined") return null;
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Inflate with a hard cap on output size. */
async function inflateRawCapped(bytes, cap) {
  if (typeof DecompressionStream === "undefined") throw new VaultError("no-decompression", "DecompressionStream unavailable");
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
  const parts = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > cap) { try { await reader.cancel(); } catch (e) { /* ignore */ } throw new VaultError("share-too-large", "Shared trial exceeds " + cap + " bytes after decompression"); }
    parts.push(value);
  }
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) { out.set(p, off); off += p.byteLength; }
  return out;
}

/**
 * Encode a share link fragment. options: { title?, build?, summary?, verification?, compress = true }
 * Returns "#trial=1d.<payload>.<check>" (or 1u when uncompressed).
 */
export async function encodeShareLink(configOrBundle, options = {}) {
  const cfg = configOrBundle && configOrBundle.config ? configOrBundle.config : configOrBundle;
  const canonical = canonicalConfig(cfg);
  const hash = "sha256:" + (await sha256Hex(canonicalize(canonical)));
  const env = { v: 1, kind: "config", config: canonical, configHash: hash };
  if (options.title && configOrBundle && configOrBundle.title) env.title = String(configOrBundle.title).slice(0, 200);
  if (options.build) env.build = options.build;
  if (options.summary) env.summary = options.summary;
  if (options.verification) env.verification = options.verification;
  const bytes = new TextEncoder().encode(canonicalize(env));
  if (bytes.length > SHARE_MAX_DECODED_BYTES) throw new VaultError("share-too-large", "Configuration too large to share by link");
  let codec = "u", payload = bytes;
  if (options.compress !== false) {
    const z = await deflateRaw(bytes);
    if (z && z.length < bytes.length) { codec = "d"; payload = z; }
  }
  const check = b64urlEncode(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))).slice(0, 8);
  return "#trial=1" + codec + "." + b64urlEncode(payload) + "." + check;
}

/**
 * Decode a share link (full URL, hash, or bare fragment body).
 * Returns { envelope, config, configHash, verified, warnings[] }.
 */
export async function decodeShareLink(link) {
  if (typeof link !== "string") throw new VaultError("bad-link", "Link must be a string");
  let frag = link;
  const h = frag.indexOf("#");
  if (h !== -1) frag = frag.slice(h + 1);
  const params = new URLSearchParams(frag);
  const body = params.get("trial");
  if (!body) throw new VaultError("bad-link", "No trial fragment");
  if (body.length > SHARE_MAX_ENCODED_CHARS) throw new VaultError("share-too-large", "Share fragment too long");
  const parts = body.split(".");
  if (parts.length < 2 || parts.length > 3) throw new VaultError("bad-link", "Malformed trial fragment");
  const head = parts[0];
  if (!/^1[ud]$/.test(head)) throw new VaultError("unsupported-version", "This link was made by a newer version or uses an unsupported codec");
  const codec = head[1];
  let bytes = b64urlDecode(parts[1]);
  if (codec === "d") bytes = await inflateRawCapped(bytes, SHARE_MAX_DECODED_BYTES);
  else if (bytes.length > SHARE_MAX_DECODED_BYTES) throw new VaultError("share-too-large", "Shared trial exceeds size cap");
  let env;
  try { env = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)); }
  catch (e) { throw new VaultError("bad-json", "Share payload is not valid JSON"); }
  if (!isPlainObject(env)) throw new VaultError("bad-json", "Share payload must be an object");
  assertSafe(env);
  if (env.v !== 1) throw new VaultError("unsupported-version", "This link was made by a newer version");
  const warnings = [];
  const errors = validateLabConfig(env.config);
  if (errors.length) throw new VaultError("invalid-config", errors.join("; "));
  const recomputed = await configHash(env.config);
  let verified = true;
  if (env.configHash !== recomputed) { verified = false; warnings.push("Link contents do not match their checksum"); }
  if (parts[2]) {
    const check = b64urlEncode(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))).slice(0, 8);
    if (check !== parts[2]) { verified = false; warnings.push("Integrity hint mismatch"); }
  }
  return {
    envelope: env,
    config: canonicalConfig(env.config),
    configHash: recomputed,
    verified,
    warnings,
    view: params.get("view") || null,
    t: params.get("t") !== null && Number.isFinite(Number(params.get("t"))) ? Number(params.get("t")) : null
  };
}
