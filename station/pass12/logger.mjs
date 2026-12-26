/**
 * logger.mjs — Multi-channel bench telemetry logger, hardware-in-the-loop ready.
 *
 * Channels (CSV / serial line format):  t_ms,pressure_kpa,disp_mm,imu_g,current_ma
 *
 * Sources:
 *   - simulated bench stream (createSimulatedBenchStream): capsule shell motion from
 *     the Pass 6 nonsmooth solver, with a chamber-pressure proxy, IMU and coil current.
 *   - CSV upload (parseBenchCSV / ingestCSV)
 *   - Web Serial line stream (createSerialLineParser): buffers partial lines across
 *     chunks, exactly as a USB CDC / UART device delivers them.
 *
 * Storage: fixed-capacity Float64 ring buffer per channel. When full, the oldest
 * sample is overwritten and counted (droppedOldest) — bounded memory, no growth.
 * Backpressure: push() accepts at most maxBatchPerPush samples per call and
 * returns the unaccepted remainder so the producer can retry (producer-side
 * backpressure) instead of silently losing a burst. Optional monotonic check
 * rejects out-of-order timestamps and counts them.
 *
 * Event markers: "wall contraction", "capsule stall", "fault injected" (or custom),
 * timestamped against the latest sample.
 *
 * Handoff: toOverlayInput() -> { t (s), x (mm) } for Pass 6 sim-overlay.mjs
 * compareTrajectories(); compareWithSim() runs that comparison directly.
 *
 * Exports are POSIX decimals via Pass 8 units.mjs.
 */

import { formatExportPOSIX } from "../pass8/units.mjs";
import { compareTrajectories } from "../pass6/sim-overlay.mjs";

export const LOGGER_VERSION = "logger/1.0.0";
export const CHANNELS = Object.freeze(["t_ms", "pressure_kpa", "disp_mm", "imu_g", "current_ma"]);
export const MARKER_LABELS = Object.freeze(["wall contraction", "capsule stall", "fault injected"]);

export function createBenchLogger(options = {}) {
  const capacity = options.capacity ?? 5000;
  if (!Number.isInteger(capacity) || capacity < 2) throw new RangeError("capacity must be an integer >= 2");
  const maxBatch = options.maxBatchPerPush ?? 1000;
  const monotonic = options.monotonic !== false;
  const data = {};
  for (const c of CHANNELS) data[c] = new Float64Array(capacity);
  let start = 0, count = 0, total = 0, droppedOldest = 0, rejected = 0, backpressureEvents = 0, deferredTotal = 0;
  const markers = [];
  const phys = (i) => (start + i) % capacity;
  const at = (c, i) => data[c][phys(i)];

  function normaliseSample(s) {
    if (Array.isArray(s) || ArrayBuffer.isView(s)) {
      const o = {};
      CHANNELS.forEach((c, i) => { o[c] = Number(s[i]); });
      return o;
    }
    if (s && typeof s === "object") {
      const o = {};
      for (const c of CHANNELS) o[c] = s[c] === undefined || s[c] === "" ? NaN : Number(s[c]);
      return o;
    }
    return null;
  }

  function append(o) {
    if (!o || !CHANNELS.every((c) => Number.isFinite(o[c]))) { rejected++; return false; }
    if (monotonic && count > 0 && o.t_ms < at("t_ms", count - 1)) { rejected++; return false; }
    let idx;
    if (count < capacity) { idx = phys(count); count++; }
    else { idx = start; start = (start + 1) % capacity; droppedOldest++; }
    for (const c of CHANNELS) data[c][idx] = o[c];
    total++;
    return true;
  }

  /**
   * Push a batch. Accepts up to maxBatchPerPush samples; returns
   * { accepted, rejected, deferred: [...unaccepted samples], backpressure }.
   */
  function push(batch) {
    const arr = Array.isArray(batch) ? batch : [batch];
    const limit = Math.min(arr.length, maxBatch);
    let accepted = 0; const rejBefore = rejected;
    for (let i = 0; i < limit; i++) if (append(normaliseSample(arr[i]))) accepted++;
    const deferred = arr.slice(limit);
    if (deferred.length) { backpressureEvents++; deferredTotal += deferred.length; }
    return { accepted, rejected: rejected - rejBefore, deferred, backpressure: deferred.length > 0 };
  }

  /** Push everything, honouring backpressure by looping over deferred remainders. */
  function pushAll(batch) {
    let rest = Array.isArray(batch) ? batch : [batch];
    let accepted = 0, rej = 0, rounds = 0;
    while (rest.length) {
      const r = push(rest);
      accepted += r.accepted; rej += r.rejected; rest = r.deferred; rounds++;
    }
    return { accepted, rejected: rej, rounds };
  }

  function parseLine(line) {
    const s = String(line).trim();
    if (!s || s.startsWith("#")) return { skip: true };
    const parts = s.split(/[,;\t]/).map((x) => x.trim());
    if (parts.some((p) => p !== "" && !Number.isFinite(Number(p))) ) {
      // header or text line
      if (parts[0].toLowerCase().replace(/[^a-z]/g, "").startsWith("t")) return { skip: true, header: parts };
      return { bad: true };
    }
    if (parts.length < CHANNELS.length) return { bad: true };
    const o = {};
    CHANNELS.forEach((c, i) => { o[c] = parts[i] === "" ? NaN : Number(parts[i]); });
    return { sample: o };
  }

  function ingestCSV(text) {
    const lines = String(text).split(/\r?\n/);
    const samples = [];
    let skipped = 0, bad = 0;
    for (const l of lines) {
      const r = parseLine(l);
      if (r.skip) { skipped++; continue; }
      if (r.bad) { bad++; continue; }
      samples.push(r.sample);
    }
    const res = pushAll(samples);
    return { ...res, parsed: samples.length, skipped, malformed: bad };
  }

  /** Streaming line parser for Web Serial (or any chunked text source). */
  function createSerialLineParser() {
    let buf = "";
    let lines = 0, bad = 0;
    const dec = typeof TextDecoder !== "undefined" ? new TextDecoder() : null;
    function feed(chunk) {
      buf += typeof chunk === "string" ? chunk : dec.decode(chunk, { stream: true });
      const out = [];
      let nl;
      while ((nl = buf.search(/[\r\n]/)) >= 0) {
        const line = buf.slice(0, nl);
        buf = buf.slice(nl + 1).replace(/^\n/, "");
        const r = parseLine(line);
        lines++;
        if (r.sample) out.push(r.sample); else if (r.bad) bad++;
      }
      const res = out.length ? pushAll(out) : { accepted: 0, rejected: 0 };
      return { samples: out.length, accepted: res.accepted, pending: buf.length };
    }
    return { feed, flush() { const rest = buf; buf = ""; return rest ? feed(rest + "\n") : { samples: 0, accepted: 0, pending: 0 }; }, get lines() { return lines; }, get bad() { return bad; } };
  }

  function latest() {
    if (!count) return null;
    const o = {};
    for (const c of CHANNELS) o[c] = at(c, count - 1);
    return o;
  }

  function mark(label, tMs, note = "") {
    const lab = String(label ?? "").trim();
    if (!lab) throw new TypeError("marker label required");
    const last = latest();
    const t = Number.isFinite(tMs) ? tMs : last ? last.t_ms : 0;
    const m = { id: markers.length + 1, label: lab, t_ms: t, note: String(note), known: MARKER_LABELS.includes(lab) };
    markers.push(m);
    return m;
  }

  function toArrays() {
    const out = {};
    for (const c of CHANNELS) {
      const a = new Float64Array(count);
      for (let i = 0; i < count; i++) a[i] = at(c, i);
      out[c] = a;
    }
    return out;
  }

  /** Rolling stats over the last windowMs of samples (default 1000 ms), per channel. */
  function rollingStats(windowMs = 1000) {
    const out = { windowMs, n: 0 };
    if (!count) { for (const c of CHANNELS.slice(1)) out[c] = { rms: 0, peak: 0, mean: 0, min: 0, max: 0 }; return out; }
    const tEnd = at("t_ms", count - 1);
    let i0 = count - 1;
    while (i0 > 0 && tEnd - at("t_ms", i0 - 1) < windowMs - 1e-9) i0--;
    out.n = count - i0;
    out.tStartMs = at("t_ms", i0); out.tEndMs = tEnd;
    for (const c of CHANNELS.slice(1)) {
      let sq = 0, sum = 0, peak = 0, mn = Infinity, mx = -Infinity;
      for (let i = i0; i < count; i++) {
        const v = at(c, i);
        sq += v * v; sum += v; if (Math.abs(v) > peak) peak = Math.abs(v);
        if (v < mn) mn = v; if (v > mx) mx = v;
      }
      out[c] = { rms: Math.sqrt(sq / out.n), peak, mean: sum / out.n, min: mn, max: mx };
    }
    return out;
  }

  const fx = (v) => formatExportPOSIX(Number(v.toFixed(6)));

  function toCSV() {
    const lines = ["# micromotion.bench-log/1 logger=" + LOGGER_VERSION + " samples=" + count + " dropped_oldest=" + droppedOldest, CHANNELS.join(",")];
    for (let i = 0; i < count; i++) lines.push(CHANNELS.map((c) => fx(at(c, i))).join(","));
    if (markers.length) {
      lines.push("# markers: id,t_ms,label,note");
      for (const m of markers) lines.push("# marker," + m.id + "," + fx(m.t_ms) + "," + m.label.replace(/,/g, ";") + "," + m.note.replace(/,/g, ";"));
    }
    return lines.join("\n") + "\n";
  }

  function toJSON() {
    const a = toArrays();
    return JSON.stringify({
      schema: "micromotion.bench-log/1", logger: LOGGER_VERSION, channels: CHANNELS,
      stats: { stored: count, total, droppedOldest, rejected, backpressureEvents, deferredTotal },
      markers,
      samples: Array.from({ length: count }, (_, i) => Object.fromEntries(CHANNELS.map((c) => [c, Number(a[c][i].toFixed(6))]))),
    }, null, 1);
  }

  /** Bench displacement trajectory for sim-overlay: t in seconds, x in mm, origin at first stored sample. */
  function toOverlayInput(opts = {}) {
    const t = [], x = [];
    if (!count) return { t, x };
    const t0 = opts.zeroTime !== false ? at("t_ms", 0) : 0;
    for (let i = 0; i < count; i++) { t.push((at("t_ms", i) - t0) / 1000); x.push(at("disp_mm", i)); }
    return { t, x };
  }

  /**
   * Compare logged displacement with a simulated capsule trajectory.
   * simSamples: Pass 6 simulateCapsule().samples (t in s, xs in m) or { t, x } in mm.
   */
  function compareWithSim(simSamples, opts = {}) {
    const bench = toOverlayInput();
    let sim;
    if (Array.isArray(simSamples)) sim = { t: simSamples.map((s) => s.t), x: simSamples.map((s) => s.xs * 1000) };
    else sim = simSamples;
    return compareTrajectories(bench, sim, { originAlign: opts.originAlign !== false, maxLag: opts.maxLag ?? 0.5 });
  }

  function clear() { start = 0; count = 0; total = 0; droppedOldest = 0; rejected = 0; backpressureEvents = 0; deferredTotal = 0; markers.length = 0; }

  return {
    capacity, channels: CHANNELS,
    push, pushAll, ingestCSV, parseLine, createSerialLineParser,
    mark, latest, toArrays, rollingStats, toCSV, toJSON, toOverlayInput, compareWithSim, clear,
    get markers() { return markers.slice(); },
    get count() { return count; },
    get stats() { return { stored: count, total, droppedOldest, rejected, backpressureEvents, deferredTotal, capacity }; },
  };
}

/**
 * Deterministic simulated bench stream. capsuleSamples: Pass 6 samples (SI).
 * Adds seeded tracking noise to displacement, a pressure proxy from |Fint|,
 * IMU acceleration from shell velocity differences, and coil current ∝ drive.
 */
export function createSimulatedBenchStream(capsuleSamples, options = {}) {
  const rate = options.sampleRateHz ?? 100;
  const durationS = options.durationS ?? capsuleSamples[capsuleSamples.length - 1].t;
  const noiseMm = options.noiseMm ?? 0.02;
  const f = options.driveHz ?? 20;
  let seed = (options.seed ?? 8388) >>> 0;
  const rnd = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
  const ts = capsuleSamples.map((s) => s.t);
  const interp = (key, t) => {
    if (t <= ts[0]) return capsuleSamples[0][key];
    if (t >= ts[ts.length - 1]) return capsuleSamples[ts.length - 1][key];
    let lo = 0, hi = ts.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ts[m] <= t) lo = m; else hi = m; }
    const a = (t - ts[lo]) / (ts[hi] - ts[lo]);
    return capsuleSamples[lo][key] + a * (capsuleSamples[hi][key] - capsuleSamples[lo][key]);
  };
  const n = Math.floor(durationS * rate + 1e-9) + 1;
  const rows = [];
  for (let k = 0; k < n; k++) {
    const t = k / rate;
    const xs = interp("xs", t) * 1000 + noiseMm * gauss();
    const vs = interp("vs", t);
    const acc = (interp("vs", t + 1 / rate) - interp("vs", t - 1 / rate)) * rate / 2 / 9.81;
    const pressure = 12 + 8 * Math.abs(Math.sin(Math.PI * t / 2)); // illustrative chamber pressure proxy
    const current = 180 * Math.sin(2 * Math.PI * f * t);
    rows.push({ t_ms: t * 1000, pressure_kpa: pressure, disp_mm: xs, imu_g: acc + 0.01 * gauss(), current_ma: current + 0.5 * gauss(), vs });
  }
  return rows;
}
