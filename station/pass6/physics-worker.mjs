
/**
 * physics-worker.mjs — transferable Float64/Float32 physics worker (protocol 2, "MMP2").
 *
 * Works without SharedArrayBuffer (crossOriginIsolated === false on the live host).
 * Buffers are exclusively owned and ping-ponged with postMessage(msg, [buffer]).
 *
 * Frame layout (Pass 2 section 3.1):
 *   bytes 0..255   header, 32 x Float64
 *   bytes 256..    body block: bodyCount x stride Float32, then particle block: particleCount x 4 Float32
 *
 * Messages (main -> worker): init, start, pause, setParams, injectFault, step, recycle, snapshot, restore, verify
 * Messages (worker -> main): ready, frame, snapshot, heartbeat, verification, error, fault
 *
 * Can run as a dedicated worker (browser) or be driven directly in Node through
 * createWorkerCore(post) for tests and for main-thread compatibility mode.
 *
 * Opaque-origin srcdoc note: see ARCHITECTURE_NOTE below.
 */

import { createCapsuleSim, runBifurcationSweep, FAMILIES, SOLVER_VERSION } from "./capsule-nonsmooth.mjs";

export const MAGIC = 0x4d4d5032;
export const PROTOCOL = 2;
export const HEADER_FLOATS = 32;
export const HEADER_BYTES = 256;
export { FAMILIES };

export const ARCHITECTURE_NOTE = [
  "Opaque-origin srcdoc architecture choice:",
  "- Now (interview build): keep each tool self-contained. Start the physics worker from a Blob URL created",
  "  inside the srcdoc document (allowed for opaque origins when CSP permits worker-src blob:). Transferable",
  "  ArrayBuffers between that worker and the tool's own main thread work normally. Anything that must be saved",
  "  is transferred tool -> shell by postMessage with e.source checks, and the parent-shell vault stores it.",
  "- Limits of srcdoc without allow-same-origin: relative fetch of .wasm/.onnx can fail, hardware APIs",
  "  (Web Serial, Web Bluetooth, getUserMedia) are blocked, and a Service Worker does not cleanly control",
  "  opaque frames. Do not put Logger hardware-in-the-loop or WASM loading inside srcdoc.",
  "- After the interview: migrate tools to same-origin ES modules served from the site origin. Then WASM/ONNX",
  "  load by URL, hardware APIs can be permission-gated in the shell, and offline caching works. The worker",
  "  protocol here does not change; only how the worker script is loaded changes.",
].join("\n");

/* ------------------------------------------------------------------ seeded RNG */

export function splitmix32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x9e3779b9) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 16), 0x21f0aaad);
    t = Math.imul(t ^ (t >>> 15), 0x735a2d97);
    return (t ^ (t >>> 15)) >>> 0;
  };
}

export function createXoshiro128ss(seed) {
  const sm = splitmix32(seed);
  let s = Uint32Array.from([sm(), sm(), sm(), sm()]);
  const rotl = (x, k) => ((x << k) | (x >>> (32 - k))) >>> 0;
  return {
    next() {
      const result = Math.imul(rotl(Math.imul(s[1], 5) >>> 0, 7), 9) >>> 0;
      const t = (s[1] << 9) >>> 0;
      s[2] ^= s[0]; s[3] ^= s[1]; s[1] ^= s[2]; s[0] ^= s[3]; s[2] ^= t;
      s[3] = rotl(s[3], 11);
      return result >>> 0;
    },
    uniform() { return this.next() / 4294967296; },
    state() { return Uint32Array.from(s); },
    setState(v) { s = Uint32Array.from(v); },
  };
}

export function gaussian(rng) {
  let spare = null;
  return function () {
    if (spare !== null) { const v = spare; spare = null; return v; }
    let a = rng.uniform(), b = rng.uniform();
    if (a < 1e-300) a = 1e-300;
    const r = Math.sqrt(-2 * Math.log(a));
    spare = r * Math.sin(2 * Math.PI * b);
    return r * Math.cos(2 * Math.PI * b);
  };
}

/* ------------------------------------------------------------------ kernels */

export const K_B = 1.380649e-23;

/** Stokes-Einstein diffusion coefficient, m^2/s. */
export function stokesEinsteinD(temperatureK, viscosityPaS, radiusM) {
  return (K_B * temperatureK) / (6 * Math.PI * viscosityPaS * radiusM);
}

/** Helical low-Re RFT model, identical to the live Simulator (Axial RFT v1). Inputs in display units. */
export const HELIX_DEFAULTS = Object.freeze({ frequency: 18, field: 6, viscosity: 2.5, flow: 12, pitch: 13, radius: 3, turns: 4 });
export function helicalRFT(input = {}) {
  const i = { ...HELIX_DEFAULTS, ...input };
  const PI = Math.PI;
  const e = i.viscosity * 0.001, t = i.pitch * 1e-6, n = i.radius * 1e-6;
  const r = Math.hypot(t, 2 * PI * n), s = i.turns * r, a = t / r, o = (2 * PI * n) / r;
  const c = (2 * PI * e) / (Math.log((2 * t) / 62e-8) - 0.5);
  const l = (4 * PI * e) / (Math.log((2 * t) / 62e-8) + 0.5);
  const u = s * (c * a * a + l * o * o) + 6 * PI * e * 48e-7;
  const f = s * (l - c) * a * o * n;
  const p = s * (l * a * a + c * o * o) * n * n + 8 * PI * e * 48e-7 ** 3 - (f * f) / u;
  const stepout = (4e-13 * i.field * 0.001) / (2 * PI * p);
  const advance = ((2 * PI * f) / u) * 1e6;
  return { stepout, advance, drag: p, settings: i };
}
/** Mean body rotation rate (Hz) at drive frequency fd, with step-out. */
export function helicalRotationRate(fd, fc) {
  return fd <= fc ? fd : (fc * fc) / (fd + Math.sqrt(fd * fd - fc * fc));
}

function createCapsuleKernel(config) {
  const sim = createCapsuleSim({ params: config.params || {} });
  if (config.initial) sim.setState(config.initial);
  return {
    kind: "capsule",
    advance(dt) { sim.advanceTo(sim.t + dt); },
    write(bodies) {
      const s = sim.state;
      bodies[0] = s.xs; bodies[1] = 0; bodies[2] = 0; bodies[7] = s.vs;
      bodies[8] = s.xm; bodies[9] = 0; bodies[10] = 0; bodies[15] = s.q;
    },
    bodies: 2,
    finite() { return sim.isFinite(); },
    snapshot() { const g = sim.gridState(); return { state: Float64Array.from([g.t, ...g.S]), mode: g.mode }; },
    sim,
  };
}

function createHelixKernel(config) {
  const m = helicalRFT(config.params || {});
  const fd = m.settings.frequency;
  const rate = helicalRotationRate(fd, m.stepout);
  const speed = (m.advance * rate - m.settings.flow) * 1e-6; // m/s
  let x = 0, phase = 0;
  return {
    kind: "helix",
    metrics: { stepout: m.stepout, advance: m.advance, rate, speed: m.advance * rate - m.settings.flow },
    advance(dt) { x += speed * dt; phase += 2 * Math.PI * rate * dt; },
    write(bodies) { bodies[0] = x; bodies[1] = 0; bodies[2] = 0; bodies[6] = phase; bodies[7] = speed; },
    bodies: 1,
    finite() { return Number.isFinite(x) && Number.isFinite(phase); },
    snapshot() { return { state: Float64Array.from([x, phase]) }; },
  };
}

function createBrownianKernel(config, rng) {
  const p = { temperatureK: 298, viscosity: 1.0e-3, radius: 10e-9, particles: 256, dimensions: 2, ...(config.params || {}) };
  const D = stokesEinsteinD(p.temperatureK, p.viscosity, p.radius);
  const n = p.particles, dim = p.dimensions;
  const pos = new Float64Array(n * dim);
  const g = gaussian(rng);
  return {
    kind: "brownian",
    D, particles: n, dimensions: dim,
    advance(dt) {
      const s = Math.sqrt(2 * D * dt);
      for (let i = 0; i < pos.length; i++) pos[i] += s * g();
    },
    write(bodies, particles) {
      const count = Math.min(n, Math.floor(particles.length / 4));
      for (let i = 0; i < count; i++) {
        particles[4 * i] = pos[i * dim];
        particles[4 * i + 1] = dim > 1 ? pos[i * dim + 1] : 0;
        particles[4 * i + 2] = dim > 2 ? pos[i * dim + 2] : 0;
        particles[4 * i + 3] = 0;
      }
    },
    bodies: 1,
    msd() {
      let s = 0;
      for (let i = 0; i < n; i++) for (let d = 0; d < dim; d++) s += pos[i * dim + d] ** 2;
      return s / n;
    },
    finite() { for (let i = 0; i < pos.length; i++) if (!Number.isFinite(pos[i])) return false; return true; },
    snapshot() { return { state: Float64Array.from(pos) }; },
    positions: pos,
  };
}

export function frameBytes(maxBodies, maxParticles, stride = 8) {
  return HEADER_BYTES + 4 * (maxBodies * stride + maxParticles * 4);
}

/* ------------------------------------------------------------------ core */

/**
 * Create the worker core. post(message, transferList) sends to the owner.
 */
export function createWorkerCore(post, options = {}) {
  const now = options.now || (() => (typeof performance !== "undefined" ? performance.now() : Date.now()));
  let pool = [];
  let kernel = null;
  let rng = createXoshiro128ss(8388);
  let seed = 8388;
  let running = false;
  let step = 0, simTime = 0, seq = 0, dropped = 0;
  let dt = 1 / 2000;
  let publishEvery = 1;
  let stepsSincePublish = 0;
  let maxBodies = 8, maxParticles = 0, stride = 8;
  let budgetMs = 50;
  let checkpoint = null;
  let recoveries = 0;
  let lastHeartbeat = 0;
  let config = {};

  function reply(msg, transfer) { post(msg, transfer || []); }

  function init(msg) {
    if (msg.protocol !== undefined && msg.protocol !== PROTOCOL) {
      reply({ type: "error", code: "PROTOCOL", message: "expected protocol 2" });
      return;
    }
    config = msg.config || {};
    if (config.family !== undefined && !FAMILIES.includes(config.family)) {
      reply({ type: "error", code: "FAMILY", message: "unknown family " + String(config.family) });
      return;
    }
    seed = (msg.seed ?? config.seed?.value ?? 8388) >>> 0;
    rng = createXoshiro128ss(seed);
    maxBodies = msg.maxBodies ?? 8;
    maxParticles = msg.maxParticles ?? 0;
    stride = msg.stride ?? 8;
    pool = (msg.buffers || []).slice();
    dt = msg.dt ?? config.dt ?? 1 / 2000;
    publishEvery = msg.publishEvery ?? 1;
    budgetMs = msg.budgetMs ?? 50;
    const kind = msg.kernel || config.kernel || "capsule";
    if (kind === "capsule") kernel = createCapsuleKernel(config);
    else if (kind === "helix") kernel = createHelixKernel(config);
    else if (kind === "brownian") kernel = createBrownianKernel(config, rng);
    else { reply({ type: "error", code: "KERNEL", message: "unknown kernel " + kind }); return; }
    step = 0; simTime = 0; seq = 0; dropped = 0; recoveries = 0;
    checkpoint = kernel.snapshot();
    reply({ type: "ready", solverVersion: SOLVER_VERSION, kernel: kind, protocol: PROTOCOL, sharedArrayBuffer: typeof SharedArrayBuffer !== "undefined" });
  }

  function publish(flagsExtra = 0) {
    if (!pool.length) { dropped++; return false; }
    const buf = pool.pop();
    const h = new Float64Array(buf, 0, HEADER_FLOATS);
    const bodyFloats = maxBodies * stride;
    const f32 = new Float32Array(buf, HEADER_BYTES, bodyFloats + maxParticles * 4);
    const bodies = f32.subarray(0, bodyFloats);
    const particles = f32.subarray(bodyFloats);
    bodies.fill(0); particles.fill(0);
    kernel.write(bodies, particles);
    seq++;
    h.fill(0);
    h[0] = MAGIC; h[1] = PROTOCOL; h[2] = seq; h[3] = step; h[4] = simTime; h[5] = now();
    h[6] = kernel.bodies; h[7] = kernel.particles || 0; h[8] = stride;
    h[9] = (running ? 0 : 1) | flagsExtra | (dropped ? 16 : 0);
    h[15] = 1 / dt;
    h[16] = dropped;
    h[17] = seed;
    reply({ type: "frame", seq, buffer: buf }, [buf]);
    return true;
  }

  function restoreCheckpoint() {
    if (!checkpoint) return;
    if (kernel.kind === "capsule") {
      kernel.sim.restore({ state: Float64Array.from(checkpoint.state), mode: checkpoint.mode });
    } else if (kernel.kind === "brownian") {
      kernel.positions.set(checkpoint.state);
    }
  }

  /** Advance n fixed steps with watchdog. Returns false if halted. */
  function advance(n) {
    const start = now();
    for (let i = 0; i < n; i++) {
      kernel.advance(dt);
      step++;
      simTime += dt;
      if (!kernel.finite()) {
        recoveries++;
        if (checkpoint && recoveries <= 3) {
          restoreCheckpoint();
          dt = dt / 2;
          reply({ type: "fault", code: "NONFINITE", message: "non-finite state; restored checkpoint and halved step", recoveries, dt });
        } else {
          running = false;
          reply({ type: "error", code: "NONFINITE", message: "simulation became unstable", recoveries });
        }
        return false;
      }
      stepsSincePublish++;
      if (stepsSincePublish >= publishEvery) { stepsSincePublish = 0; publish(); }
      if ((i & 63) === 63 && now() - start > budgetMs) {
        reply({ type: "fault", code: "BUDGET", message: "wall-clock budget exceeded; batch truncated", step });
        break;
      }
    }
    if (kernel.finite()) checkpoint = kernel.snapshot();
    heartbeat();
    return true;
  }

  function heartbeat() {
    const t = now();
    if (t - lastHeartbeat >= 250) { lastHeartbeat = t; reply({ type: "heartbeat", step, simTime, wallMs: t }); }
  }

  function handle(msg) {
    try {
      switch (msg.type) {
        case "init": init(msg); break;
        case "start": running = true; break;
        case "pause": running = false; break;
        case "step": advance(msg.n ?? 1); break;
        case "recycle": if (msg.buffer) pool.push(msg.buffer); break;
        case "setParams": config = { ...config, ...(msg.patch || {}) }; break;
        case "injectFault":
          if (msg.fault?.kind === "nan" && kernel.kind === "brownian") kernel.positions[0] = NaN;
          break;
        case "snapshot": {
          const s = kernel.snapshot();
          const state = Float64Array.from(s.state);
          reply({ type: "snapshot", id: msg.id, step, state, rng: rng.state() }, [state.buffer]);
          break;
        }
        case "restore": {
          if (msg.state) { checkpoint = { state: Float64Array.from(msg.state), mode: msg.mode }; restoreCheckpoint(); }
          if (msg.rng) rng.setState(msg.rng);
          reply({ type: "restored", id: msg.id, step });
          break;
        }
        case "verify": reply({ type: "verification", id: msg.id, note: "run verify-physics.mjs for the full suite" }); break;
        case "bifurcation": {
          const res = runBifurcationSweep(msg.options || {});
          reply({ type: "bifurcation", id: msg.id, result: { ...res, rows: res.rows.map((r) => ({ ...r, poincare: Array.from(r.poincare) })) } });
          break;
        }
        case "heartbeat": lastHeartbeat = 0; heartbeat(); break;
        default: reply({ type: "error", code: "UNKNOWN", message: "unknown message " + msg.type });
      }
    } catch (err) {
      reply({ type: "error", code: "EXCEPTION", message: String((err && err.message) || err) });
    }
  }

  return {
    handle,
    advance,
    publish,
    heartbeat,
    get kernel() { return kernel; },
    get poolSize() { return pool.length; },
    get stats() { return { step, simTime, seq, dropped, recoveries, dt }; },
  };
}

/* ------------------------------------------------------------------ worker bootstrap */

let nodePort = null;
if (typeof process !== "undefined" && process.versions && process.versions.node) {
  try { const wt = await import("node:worker_threads"); if (!wt.isMainThread && wt.parentPort) nodePort = wt.parentPort; } catch { nodePort = null; }
}
const dedicated = typeof WorkerGlobalScope !== "undefined" && typeof self !== "undefined" && self instanceof WorkerGlobalScope;

if (dedicated) {
  const core = createWorkerCore((msg, transfer) => self.postMessage(msg, transfer));
  self.onmessage = (e) => core.handle(e.data);
} else if (nodePort) {
  const core = createWorkerCore((msg, transfer) => nodePort.postMessage(msg, transfer));
  nodePort.on("message", (m) => core.handle(m));
}

/**
 * Main-thread helper: create a worker from a bundled source string via Blob URL
 * (works inside opaque-origin srcdoc when CSP allows worker-src blob:).
 */
export function createBlobWorker(source) {
  const blob = new Blob([source], { type: "text/javascript" });
  const url = URL.createObjectURL(blob);
  const w = new Worker(url, { type: "module" });
  w.addEventListener("error", () => URL.revokeObjectURL(url), { once: true });
  return w;
}
