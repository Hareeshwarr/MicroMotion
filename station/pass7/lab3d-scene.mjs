/**
 * lab3d-scene.mjs — Three.js PBR Lab3D scene, stencil-capped cutaway, GPU-instanced
 * vector fields, 4D replay ring buffer and synced A/B comparison.
 *
 * Wiring:
 *   Pass 6 physics-worker.mjs  -> decodeWorkerFrame(buffer) reads the MMP2 frame
 *                                 (256-byte Float64 header + Float32 body block).
 *   Pass 6 capsule-nonsmooth   -> replay frames store [xs, xm, q, vs] per sample.
 *   Pass 6 sim-overlay.mjs     -> replayTrajectory() feeds compareTrajectories().
 *   Pass 5 bridge.js v2        -> attachBridge(toolBridge): theme.set, a11y.set
 *                                 (reducedMotion), snapshot.read / snapshot.restore.
 *   Pass 5 micromotion-sota.css-> canvas lives in .stage; legend uses .legend.
 *   Pass 7 colormaps.mjs       -> arrow colours and LUT texture.
 *
 * three is injected (createLab3DScene(THREE, canvas, opts)) so the same file
 * works with an import map ("three"), a bundler, or Node tests with a stub.
 * The stencil cutaway needs a stencil buffer: WebGLRenderer({ stencil: true }).
 * WebGPURenderer has no stencil clipping path in three r188, so on WebGPU the
 * scene falls back to plain clipping plus a translucent cap and reports
 * cutawayMode === "clip-fallback".
 *
 * Units: scene units are millimetres. Worker frames are SI metres and are
 * converted on decode (x1000).
 */

import { sampleColormap, colormapLUTBytes, normaliseScalar } from "./colormaps.mjs";

export const MMP2_MAGIC = 0x4d4d5032;
export const MMP2_HEADER_FLOATS = 32;

/* ============================================================ worker frames */

/**
 * Decode a Pass 6 MMP2 frame. Returns SI values plus mm copies for rendering.
 * Body layout (stride 8): [x, y, z, qx, qy, qz, qw, aux].
 * Capsule kernel: body 0 = shell (x = xs, aux = vs), body 1 = internal mass (x = xm, aux = q).
 */
export function decodeWorkerFrame(buffer) {
  if (!(buffer instanceof ArrayBuffer)) {
    if (ArrayBuffer.isView(buffer)) buffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
    else throw new TypeError("decodeWorkerFrame expects an ArrayBuffer");
  }
  const h = new Float64Array(buffer, 0, MMP2_HEADER_FLOATS);
  if (h[0] !== MMP2_MAGIC) throw new Error("bad frame magic");
  const bodyCount = h[6], particleCount = h[7], stride = h[8] || 8;
  const f32 = new Float32Array(buffer, 256, bodyCount * stride + particleCount * 4);
  const bodies = [];
  for (let b = 0; b < bodyCount; b++) {
    const o = b * stride;
    bodies.push({
      x: f32[o], y: f32[o + 1], z: f32[o + 2],
      q: [f32[o + 3], f32[o + 4], f32[o + 5], f32[o + 6]],
      aux: f32[o + 7],
    });
  }
  const particles = [];
  for (let p = 0; p < particleCount; p++) {
    const o = bodyCount * stride + p * 4;
    particles.push([f32[o], f32[o + 1], f32[o + 2], f32[o + 3]]);
  }
  const out = {
    protocol: h[1], seq: h[2], step: h[3], t: h[4],
    flags: h[9], dropped: h[16], seed: h[17],
    bodies, particles,
  };
  if (bodyCount >= 2) {
    out.capsule = {
      xs: bodies[0].x, vs: bodies[0].aux, xm: bodies[1].x, q: bodies[1].aux,
      xsMm: bodies[0].x * 1000, xmMm: bodies[1].x * 1000, qMm: bodies[1].aux * 1000,
    };
  }
  return out;
}

/** Replay state vector from a decoded capsule frame: [xs, xm, q, vs] in mm, mm, mm, mm/s. */
export function capsuleReplayValues(decoded) {
  const c = decoded.capsule;
  if (!c) throw new Error("frame has no capsule bodies");
  return [c.xsMm, c.xmMm, c.qMm, decoded.bodies[0].aux * 1000];
}

/* ============================================================ replay buffer */

/**
 * Fixed-capacity ring buffer of time-stamped state vectors.
 * recordFrame({ t, values }) appends in non-decreasing time order; when full,
 * the oldest frame is overwritten. scrubTo(t) returns the linearly
 * interpolated state at time t (clamped to the stored range).
 */
export function createReplayBuffer(capacity = 1800) {
  if (!Number.isInteger(capacity) || capacity < 2) throw new RangeError("capacity must be an integer >= 2");
  let dim = 0;
  let data = null;
  const times = new Float64Array(capacity);
  let start = 0;   // physical index of oldest frame
  let count = 0;
  let total = 0;   // frames ever recorded

  const phys = (logical) => (start + logical) % capacity;
  const timeAt = (logical) => times[phys(logical)];
  const valueAt = (logical, k) => data[phys(logical) * dim + k];

  function recordFrame(frame) {
    const t = Number(frame.t);
    const values = frame.values;
    if (!Number.isFinite(t)) throw new TypeError("frame.t must be finite");
    if (!values || typeof values.length !== "number" || values.length === 0) throw new TypeError("frame.values must be a non-empty array");
    if (dim === 0) { dim = values.length; data = new Float64Array(capacity * dim); }
    if (values.length !== dim) throw new RangeError("frame dimension changed");
    for (let k = 0; k < dim; k++) if (!Number.isFinite(values[k])) throw new RangeError("non-finite state value");
    if (count > 0 && t < timeAt(count - 1)) throw new RangeError("frames must be recorded in non-decreasing time order");
    let idx;
    if (count < capacity) { idx = phys(count); count++; }
    else { idx = start; start = (start + 1) % capacity; }
    times[idx] = t;
    for (let k = 0; k < dim; k++) data[idx * dim + k] = values[k];
    total++;
    return count;
  }

  function frameAt(logical) {
    if (logical < 0 || logical >= count) throw new RangeError("frame index out of range");
    const v = new Float64Array(dim);
    for (let k = 0; k < dim; k++) v[k] = valueAt(logical, k);
    return { t: timeAt(logical), values: v };
  }

  /** Index of last frame with time <= t (or 0). */
  function lowerIndex(t) {
    let lo = 0, hi = count - 1;
    if (t <= timeAt(0)) return 0;
    if (t >= timeAt(count - 1)) return count - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (timeAt(mid) <= t) lo = mid; else hi = mid;
    }
    return lo;
  }

  function scrubTo(t) {
    if (count === 0) return null;
    const tc = Math.min(Math.max(t, timeAt(0)), timeAt(count - 1));
    const i = lowerIndex(tc);
    const out = new Float64Array(dim);
    if (i >= count - 1 || timeAt(i) === tc) {
      for (let k = 0; k < dim; k++) out[k] = valueAt(i, k);
      return { t: tc, values: out, i0: i, i1: i, alpha: 0, clamped: tc !== t };
    }
    const t0 = timeAt(i), t1 = timeAt(i + 1);
    const a = t1 > t0 ? (tc - t0) / (t1 - t0) : 0;
    for (let k = 0; k < dim; k++) {
      const v0 = valueAt(i, k);
      out[k] = v0 + a * (valueAt(i + 1, k) - v0);
    }
    return { t: tc, values: out, i0: i, i1: i + 1, alpha: a, clamped: tc !== t };
  }

  /** Nearest recorded frame index to t (for frame stepping). */
  function nearestIndex(t) {
    if (count === 0) return -1;
    const i = lowerIndex(t);
    if (i < count - 1 && Math.abs(timeAt(i + 1) - t) < Math.abs(t - timeAt(i))) return i + 1;
    return i;
  }

  return {
    capacity,
    recordFrame,
    scrubTo,
    frameAt,
    nearestIndex,
    clear() { start = 0; count = 0; total = 0; },
    toArray() { const out = []; for (let i = 0; i < count; i++) out.push(frameAt(i)); return out; },
    get count() { return count; },
    get dim() { return dim; },
    get totalRecorded() { return total; },
    get wrapped() { return total > capacity; },
    get tStart() { return count ? timeAt(0) : NaN; },
    get tEnd() { return count ? timeAt(count - 1) : NaN; },
  };
}

/**
 * Synced A/B comparison of two replay buffers over their overlapping time range.
 * B is interpolated onto A's recorded times (plus the overlap end points).
 * Returns per-channel and overall RMSE / max |delta|, and the delta series.
 * channels: optional index list (default all).
 */
export function computeABDelta(bufA, bufB, options = {}) {
  if (!bufA || !bufB || bufA.count === 0 || bufB.count === 0) throw new Error("both buffers need frames");
  const t0 = Math.max(bufA.tStart, bufB.tStart);
  const t1 = Math.min(bufA.tEnd, bufB.tEnd);
  if (!(t1 >= t0)) throw new Error("replay buffers do not overlap in time");
  const dim = Math.min(bufA.dim, bufB.dim);
  const channels = options.channels ?? Array.from({ length: dim }, (_, k) => k);
  const ts = [t0];
  for (let i = 0; i < bufA.count; i++) {
    const t = bufA.frameAt(i).t;
    if (t > t0 && t < t1) ts.push(t);
  }
  if (t1 > t0) ts.push(t1);
  const n = ts.length;
  const deltas = channels.map(() => new Float64Array(n));
  const A = channels.map(() => new Float64Array(n));
  const B = channels.map(() => new Float64Array(n));
  for (let j = 0; j < n; j++) {
    const a = bufA.scrubTo(ts[j]).values;
    const b = bufB.scrubTo(ts[j]).values;
    channels.forEach((c, ci) => {
      A[ci][j] = a[c]; B[ci][j] = b[c]; deltas[ci][j] = b[c] - a[c];
    });
  }
  let se = 0, mx = 0, cnt = 0;
  const perChannel = channels.map((c, ci) => {
    let s = 0, m = 0, bias = 0;
    for (let j = 0; j < n; j++) {
      const d = deltas[ci][j];
      s += d * d; bias += d; if (Math.abs(d) > m) m = Math.abs(d);
    }
    se += s; if (m > mx) mx = m; cnt += n;
    return { channel: c, rmse: Math.sqrt(s / n), maxAbs: m, bias: bias / n };
  });
  return {
    t: Float64Array.from(ts), n,
    rmse: Math.sqrt(se / cnt), maxAbs: mx,
    perChannel, delta: deltas, a: A, b: B,
    overlap: [t0, t1],
  };
}

/** Export one channel of a replay buffer as a { t: [], x: [] } trajectory for sim-overlay.mjs. */
export function replayTrajectory(buf, channel = 0, scale = 1) {
  const t = [], x = [];
  for (let i = 0; i < buf.count; i++) {
    const f = buf.frameAt(i);
    t.push(f.t); x.push(f.values[channel] * scale);
  }
  return { t, x };
}

/* ============================================================ keyboard map */

/** Keyboard camera/replay controls. Returns an action or null. */
export function keyToAction(ev) {
  const k = ev.key;
  const shift = !!ev.shiftKey;
  switch (k) {
    case "ArrowLeft": return shift ? "pan-left" : "orbit-left";
    case "ArrowRight": return shift ? "pan-right" : "orbit-right";
    case "ArrowUp": return shift ? "pan-up" : "orbit-up";
    case "ArrowDown": return shift ? "pan-down" : "orbit-down";
    case "+": case "=": return "zoom-in";
    case "-": case "_": return "zoom-out";
    case "c": case "C": return "toggle-cutaway";
    case "[": return "cutaway-back";
    case "]": return "cutaway-forward";
    case " ": case "k": case "K": return "play-pause";
    case ",": return "step-back";
    case ".": return "step-forward";
    case "Home": return "replay-start";
    case "End": return "replay-end";
    case "g": case "G": return "toggle-ghost";
    case "r": case "R": return "reset-view";
    default: return null;
  }
}

/* ============================================================ materials */

export const MATERIAL_PRESETS = Object.freeze({
  // Translucent viscoelastic colon mucosa: wet, scattering, slightly rough.
  mucosa: { color: 0xd98c8c, roughness: 0.42, metalness: 0.0, transmission: 0.55, thickness: 1.2, ior: 1.38, clearcoat: 0.6, clearcoatRoughness: 0.25, attenuationColor: 0xb85c5c, attenuationDistance: 6, side: "double" },
  // Brushed titanium capsule shell.
  titanium: { color: 0xb8bcc2, roughness: 0.34, metalness: 1.0, anisotropy: 0.7 },
  // Polymer (PEEK-like) capsule shell alternative.
  polymer: { color: 0xe8e2d6, roughness: 0.48, metalness: 0.0, clearcoat: 0.3 },
  // PDMS microfluidic channel: clear elastomer, n ≈ 1.41.
  pdms: { color: 0xffffff, roughness: 0.08, metalness: 0.0, transmission: 0.92, thickness: 2.0, ior: 1.41, clearcoat: 0.2 },
  // Cut cross-section cap: solid, lit, never transparent.
  cap: { color: 0xc46a6a, roughness: 0.7, metalness: 0.0 },
});

/* ============================================================ scene factory */

/**
 * createLab3DScene(THREE, canvas, opts)
 * opts: { renderer, theme, colormap, replayCapacity, reducedMotion, onAnnounce }
 */
export function createLab3DScene(THREE, canvas, opts = {}) {
  if (!THREE) throw new Error("three namespace required");
  const renderer = opts.renderer ?? new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true, alpha: false });
  const isWebGPU = !!renderer.isWebGPURenderer;
  renderer.localClippingEnabled = true;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 5000);
  const target = new THREE.Vector3(0, 0, 0);
  const orbit = { theta: Math.PI * 0.28, phi: Math.PI * 0.36, radius: 90 };

  const THEME_BG = { dark: 0x0f141a, light: 0xf4f2ee };
  let theme = opts.theme === "light" ? "light" : "dark";
  scene.background = new THREE.Color(THEME_BG[theme]);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x33404d, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(40, 70, 50);
  scene.add(key);

  const sideOf = (s) => (s === "double" ? THREE.DoubleSide : THREE.FrontSide);
  const physical = (preset) => {
    const p = { ...MATERIAL_PRESETS[preset] };
    if (p.side) { p.side = sideOf(p.side); }
    if (p.attenuationColor !== undefined) p.attenuationColor = new THREE.Color(p.attenuationColor);
    return new THREE.MeshPhysicalMaterial(p);
  };

  /* ---------------------------------------------------------- geometry */
  const root = new THREE.Group();
  scene.add(root);

  // Colon lumen: open tube along x, radius 11 mm.
  const lumenRadius = opts.lumenRadiusMm ?? 11;
  const lumenLength = opts.lumenLengthMm ?? 120;
  // Closed thick-walled tube (outer wall + inner lumen + end annuli). The stencil
  // cap algorithm needs a closed surface: with an open, zero-thickness cylinder the
  // cap plane is filled across the whole cut instead of only the wall cross-section.
  const wallMm = opts.wallMm ?? 1.5;
  const mucosaGeo = thickTube(THREE, lumenRadius, lumenRadius + wallMm, lumenLength, 96);
  const mucosaMat = physical("mucosa");
  const mucosa = new THREE.Mesh(mucosaGeo, mucosaMat);
  mucosa.name = "mucosa";
  root.add(mucosa);

  // Capsule: shell + internal mass marker, axis along x.
  const capsule = new THREE.Group();
  const shellGeo = new THREE.CapsuleGeometry(4.5, 14, 12, 32);
  shellGeo.rotateZ(Math.PI / 2);
  const shellMat = physical(opts.capsuleMaterial === "polymer" ? "polymer" : "titanium");
  const shell = new THREE.Mesh(shellGeo, shellMat);
  shell.name = "capsule-shell";
  capsule.add(shell);
  const mass = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 5, 24).rotateZ(Math.PI / 2), physical("polymer"));
  mass.name = "capsule-internal-mass";
  capsule.add(mass);
  root.add(capsule);

  // Ghost capsule for A/B comparison.
  const ghostMat = physical(opts.capsuleMaterial === "polymer" ? "polymer" : "titanium");
  ghostMat.transparent = true; ghostMat.opacity = 0.45; ghostMat.depthWrite = false;
  ghostMat.color = new THREE.Color(0x4fb3d9); // distinct tint so run B is readable over run A
  const ghost = new THREE.Mesh(shellGeo, ghostMat);
  ghost.name = "capsule-ghost-b";
  ghost.visible = false;
  root.add(ghost);

  // PDMS channel (hidden unless microfluidic family shown).
  const pdms = new THREE.Mesh(new THREE.BoxGeometry(80, 12, 12), physical("pdms"));
  pdms.name = "pdms-channel";
  pdms.visible = false;
  root.add(pdms);

  // Scale grid: 10 mm cells.
  const grid = new THREE.GridHelper(160, 16, theme === "dark" ? 0x3a4654 : 0xb8b2a8, theme === "dark" ? 0x26303b : 0xd6d1c8);
  grid.position.y = -lumenRadius - 6;
  root.add(grid);

  /* ---------------------------------------------------------- stencil cutaway */
  const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0); // keeps y <= offset
  let cutaway = { enabled: false, offset: 0 };
  const stencilGroup = new THREE.Group();
  const capMat = new THREE.MeshStandardMaterial({ ...MATERIAL_PRESETS.cap, side: THREE.DoubleSide });
  const capPlane = new THREE.Mesh(new THREE.PlaneGeometry(lumenLength + 4, lumenRadius * 2 + 4), capMat);
  capPlane.rotation.x = -Math.PI / 2;
  capPlane.renderOrder = 2;
  capPlane.visible = false;
  capPlane.name = "cutaway-cap";
  root.add(capPlane);
  root.add(stencilGroup);

  function makeStencilPass(side, op, order) {
    const m = new THREE.MeshBasicMaterial();
    m.depthWrite = false;
    m.depthTest = false;
    m.colorWrite = false;
    m.stencilWrite = true;
    m.stencilFunc = THREE.AlwaysStencilFunc;
    m.side = side;
    m.clippingPlanes = [clipPlane];
    m.stencilFail = op; m.stencilZFail = op; m.stencilZPass = op;
    const mesh = new THREE.Mesh(mucosaGeo, m);
    mesh.renderOrder = order;
    return mesh;
  }
  // Back faces increment, front faces decrement: non-zero stencil marks the interior cross-section.
  stencilGroup.add(makeStencilPass(THREE.BackSide, THREE.IncrementWrapStencilOp, 1));
  stencilGroup.add(makeStencilPass(THREE.FrontSide, THREE.DecrementWrapStencilOp, 1));
  stencilGroup.visible = false;
  capMat.stencilWrite = true;
  capMat.stencilRef = 0;
  capMat.stencilFunc = THREE.NotEqualStencilFunc;
  capMat.stencilFail = THREE.ReplaceStencilOp;
  capMat.stencilZFail = THREE.ReplaceStencilOp;
  capMat.stencilZPass = THREE.ReplaceStencilOp;

  let cutawayMode = "off";
  function applyCutaway() {
    clipPlane.constant = cutaway.offset;
    capPlane.position.y = cutaway.offset;
    if (!cutaway.enabled) {
      cutawayMode = "off";
      mucosaMat.clippingPlanes = [];
      stencilGroup.visible = false;
      capPlane.visible = false;
      mucosaMat.transparent = false;
      mucosaMat.opacity = 1;
      return;
    }
    mucosaMat.clippingPlanes = [clipPlane];
    capPlane.visible = true;
    if (isWebGPU) {
      cutawayMode = "clip-fallback";
      stencilGroup.visible = false;
      capMat.stencilWrite = false;
      capMat.transparent = true; capMat.opacity = 0.85;
    } else {
      cutawayMode = "stencil-capped";
      stencilGroup.visible = true;
      capMat.stencilWrite = true;
      capMat.transparent = false; capMat.opacity = 1;
    }
  }

  function setCutaway(enabled, offset = cutaway.offset) {
    cutaway = { enabled: !!enabled, offset: Math.max(-lumenRadius, Math.min(lumenRadius, offset)) };
    applyCutaway();
    announce("Cutaway " + (cutaway.enabled ? "on at " + cutaway.offset.toFixed(1) + " mm" : "off"));
    return { ...cutaway, mode: cutawayMode };
  }

  /* ---------------------------------------------------------- instanced arrows */
  let colormap = opts.colormap ?? "viridis";
  function createVectorField(count, options = {}) {
    const shaft = new THREE.CylinderGeometry(0.12, 0.12, 0.75, 8);
    shaft.translate(0, 0.375, 0);
    const headGeo = new THREE.ConeGeometry(0.32, 0.25, 10);
    headGeo.translate(0, 0.875, 0);
    const geo = mergeArrow(THREE, shaft, headGeo);
    geo.rotateX(Math.PI / 2); // arrow points along +z by default -> +x
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.05 });
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.name = options.name ?? "vector-field";
    mesh.frustumCulled = false;
    root.add(mesh);
    const dummy = new THREE.Object3D();
    const up = new THREE.Vector3(1, 0, 0);
    const dir = new THREE.Vector3();
    const col = new THREE.Color();
    const field = {
      mesh,
      count,
      /**
       * vectors: array of { origin: [x,y,z], vector: [x,y,z] } in mm.
       * Colour encodes |vector| between min and max (diverging maps use centre).
       */
      update(vectors, range = {}) {
        let maxMag = range.max, minMag = range.min ?? 0;
        if (maxMag === undefined) {
          maxMag = 0;
          for (const v of vectors) maxMag = Math.max(maxMag, Math.hypot(...v.vector));
        }
        const n = Math.min(count, vectors.length);
        for (let i = 0; i < n; i++) {
          const { origin, vector } = vectors[i];
          const mag = Math.hypot(vector[0], vector[1], vector[2]);
          dir.set(vector[0], vector[1], vector[2]);
          if (dir.lengthSq() > 0) dir.normalize(); else dir.copy(up);
          dummy.position.set(origin[0], origin[1], origin[2]);
          dummy.quaternion.setFromUnitVectors(up, dir);
          const s = (options.scale ?? 1) * (options.normalize ? 1 : mag / (maxMag || 1));
          dummy.scale.setScalar(Math.max(1e-3, s * (options.lengthMm ?? 6)));
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
          const t = normaliseScalar(mag, minMag, maxMag, range.centre);
          const [r, g, b] = sampleColormap(range.colormap ?? colormap, t);
          col.setRGB(r, g, b, THREE.SRGBColorSpace);
          mesh.setColorAt(i, col);
        }
        mesh.count = n;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      },
      dispose() { root.remove(mesh); geo.dispose(); mat.dispose(); },
    };
    return field;
  }

  /* ---------------------------------------------------------- replay */
  const replayA = createReplayBuffer(opts.replayCapacity ?? 1800);
  const replayB = createReplayBuffer(opts.replayCapacity ?? 1800);
  const play = { playing: false, t: 0, speed: 1, ghost: false };
  let lastWall = null;

  function applyState(values, obj) {
    // values: [xsMm, xmMm, qMm, vsMmS]
    obj.position.x = values[0];
  }

  function scrubTo(t) {
    const a = replayA.scrubTo(t);
    if (!a) return null;
    play.t = a.t;
    applyState(a.values, capsule);
    mass.position.x = a.values[1] - a.values[0];
    if (play.ghost && replayB.count) {
      const b = replayB.scrubTo(a.t);
      ghost.visible = true;
      ghost.position.x = b.values[0];
    } else ghost.visible = false;
    return a;
  }

  function recordWorkerFrame(buffer, which = "A") {
    const d = decodeWorkerFrame(buffer);
    (which === "B" ? replayB : replayA).recordFrame({ t: d.t, values: capsuleReplayValues(d) });
    return d;
  }

  function stepFrame(dir) {
    const i = replayA.nearestIndex(play.t);
    const j = Math.max(0, Math.min(replayA.count - 1, i + dir));
    if (j >= 0) scrubTo(replayA.frameAt(j).t);
  }

  /* ---------------------------------------------------------- camera */
  function updateCamera() {
    orbit.phi = Math.max(0.05, Math.min(Math.PI - 0.05, orbit.phi));
    orbit.radius = Math.max(12, Math.min(600, orbit.radius));
    camera.position.set(
      target.x + orbit.radius * Math.sin(orbit.phi) * Math.cos(orbit.theta),
      target.y + orbit.radius * Math.cos(orbit.phi),
      target.z + orbit.radius * Math.sin(orbit.phi) * Math.sin(orbit.theta),
    );
    camera.lookAt(target);
  }
  function resetView() { orbit.theta = Math.PI * 0.28; orbit.phi = Math.PI * 0.36; orbit.radius = 90; target.set(0, 0, 0); updateCamera(); }
  updateCamera();

  const announce = (text) => { if (opts.onAnnounce) opts.onAnnounce(text); };
  let reducedMotion = !!opts.reducedMotion;

  function dispatch(action) {
    const rot = 0.08, pan = 2;
    switch (action) {
      case "orbit-left": orbit.theta -= rot; break;
      case "orbit-right": orbit.theta += rot; break;
      case "orbit-up": orbit.phi -= rot; break;
      case "orbit-down": orbit.phi += rot; break;
      case "pan-left": target.x -= pan; break;
      case "pan-right": target.x += pan; break;
      case "pan-up": target.y += pan; break;
      case "pan-down": target.y -= pan; break;
      case "zoom-in": orbit.radius *= 0.9; break;
      case "zoom-out": orbit.radius /= 0.9; break;
      case "toggle-cutaway": setCutaway(!cutaway.enabled); break;
      case "cutaway-back": setCutaway(true, cutaway.offset - 0.5); break;
      case "cutaway-forward": setCutaway(true, cutaway.offset + 0.5); break;
      case "play-pause": play.playing = !play.playing; announce(play.playing ? "Replay playing" : "Replay paused"); break;
      case "step-back": play.playing = false; stepFrame(-1); break;
      case "step-forward": play.playing = false; stepFrame(1); break;
      case "replay-start": scrubTo(replayA.tStart); break;
      case "replay-end": scrubTo(replayA.tEnd); break;
      case "toggle-ghost": play.ghost = !play.ghost; scrubTo(play.t); announce(play.ghost ? "A/B ghost on" : "A/B ghost off"); break;
      case "reset-view": resetView(); break;
      default: return false;
    }
    updateCamera();
    return true;
  }

  function onKeyDown(ev) {
    const action = keyToAction(ev);
    if (!action) return;
    if (dispatch(action)) ev.preventDefault();
  }
  if (canvas && canvas.addEventListener) {
    canvas.addEventListener("keydown", onKeyDown);
    if (canvas.tabIndex < 0) canvas.tabIndex = 0;
  }

  /* ---------------------------------------------------------- context loss */
  let contextLost = false;
  function onLost(ev) {
    ev.preventDefault();
    contextLost = true;
    announce("3D view paused: graphics context lost, restoring");
  }
  function onRestored() {
    contextLost = false;
    // three re-uploads geometries, textures and programs on restore; re-apply state.
    applyCutaway();
    scene.background = new THREE.Color(THEME_BG[theme]);
    scrubTo(play.t);
    announce("3D view restored");
  }
  if (canvas && canvas.addEventListener) {
    canvas.addEventListener("webglcontextlost", onLost, false);
    canvas.addEventListener("webglcontextrestored", onRestored, false);
  }

  /* ---------------------------------------------------------- theme + bridge */
  function setTheme(next) {
    if (next !== "dark" && next !== "light") return false;
    theme = next;
    scene.background = new THREE.Color(THEME_BG[theme]);
    return true;
  }

  /**
   * Attach a Pass 5 bridge.js v2 tool bridge (createToolBridge()).
   * Uses bridge.on(kind, handler) if present.
   */
  function attachBridge(bridge) {
    if (!bridge || typeof bridge.on !== "function") return false;
    // bridge.js v2 tool API emits "theme" (string) and "a11y" ({ reducedMotion, ... }).
    bridge.on("theme", (t) => setTheme(typeof t === "string" ? t : t && t.theme));
    bridge.on("a11y", (a) => { reducedMotion = !!(a && a.reducedMotion); if (reducedMotion) play.playing = false; });
    return true;
  }

  /** Snapshot payload for bridge snapshot.read: replay time, camera, cutaway. */
  function snapshotState() {
    return { t: play.t, ghost: play.ghost, camera: { ...orbit, target: target.toArray() }, cutaway: { ...cutaway }, theme, colormap };
  }
  function restoreState(s) {
    if (!s) return false;
    if (s.camera) { Object.assign(orbit, { theta: s.camera.theta, phi: s.camera.phi, radius: s.camera.radius }); if (s.camera.target) target.fromArray(s.camera.target); }
    if (s.cutaway) setCutaway(s.cutaway.enabled, s.cutaway.offset);
    if (s.theme) setTheme(s.theme);
    if (typeof s.ghost === "boolean") play.ghost = s.ghost;
    if (Number.isFinite(s.t)) scrubTo(s.t);
    updateCamera();
    return true;
  }

  /* ---------------------------------------------------------- LUT texture */
  function createLUTTexture(name = colormap) {
    const tex = new THREE.DataTexture(colormapLUTBytes(name), 256, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  /* ---------------------------------------------------------- loop */
  function resize(w, h, dpr = 1) {
    renderer.setPixelRatio(Math.min(dpr, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }

  function render(nowMs) {
    if (contextLost) return;
    if (play.playing && replayA.count) {
      if (lastWall !== null && nowMs !== undefined) {
        let t = play.t + ((nowMs - lastWall) / 1000) * play.speed;
        if (t > replayA.tEnd) t = reducedMotion ? replayA.tEnd : replayA.tStart + ((t - replayA.tStart) % (replayA.tEnd - replayA.tStart || 1));
        if (reducedMotion && t >= replayA.tEnd) play.playing = false;
        scrubTo(t);
      }
      lastWall = nowMs ?? null;
    } else lastWall = null;
    renderer.render(scene, camera);
  }

  function dispose() {
    if (canvas && canvas.removeEventListener) {
      canvas.removeEventListener("keydown", onKeyDown);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
    }
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
    });
    renderer.dispose();
  }

  return {
    renderer, scene, camera, capsule, ghost, mucosa, pdms, grid, capPlane,
    replayA, replayB, play,
    recordWorkerFrame, scrubTo, stepFrame, dispatch,
    setCutaway, get cutawayMode() { return cutawayMode; },
    createVectorField, createLUTTexture,
    setTheme, attachBridge, snapshotState, restoreState,
    setGhost(on) { play.ghost = !!on; scrubTo(play.t); },
    compareAB(options) { return computeABDelta(replayA, replayB, options); },
    resetView, resize, render, dispose,
    get contextLost() { return contextLost; },
  };
}

/** Closed annular tube along x: outer cylinder, inner cylinder (reversed), two end annuli. */
function thickTube(THREE, rIn, rOut, length, seg) {
  const pos = [], nor = [];
  const half = length / 2;
  const P = (x, r, a) => [x, r * Math.cos(a), r * Math.sin(a)];
  const tri = (a, b, c, n) => { for (const v of [a, b, c]) { pos.push(...v); nor.push(...n); } };
  const quad = (a, b, c, d, n) => { tri(a, b, c, n); tri(a, c, d, n); };
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    const am = (a0 + a1) / 2;
    // outer wall, normals outward
    quad(P(-half, rOut, a0), P(half, rOut, a0), P(half, rOut, a1), P(-half, rOut, a1), [0, Math.cos(am), Math.sin(am)]);
    // inner wall, normals inward (toward axis)
    quad(P(-half, rIn, a1), P(half, rIn, a1), P(half, rIn, a0), P(-half, rIn, a0), [0, -Math.cos(am), -Math.sin(am)]);
    // end annuli
    quad(P(half, rIn, a0), P(half, rOut, a0), P(half, rOut, a1), P(half, rIn, a1), [1, 0, 0]);
    quad(P(-half, rIn, a1), P(-half, rOut, a1), P(-half, rOut, a0), P(-half, rIn, a0), [-1, 0, 0]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/** Merge shaft + head into one non-indexed geometry without importing examples/jsm. */
function mergeArrow(THREE, a, b) {
  const ga = a.index ? a.toNonIndexed() : a;
  const gb = b.index ? b.toNonIndexed() : b;
  const pa = ga.getAttribute("position").array, pb = gb.getAttribute("position").array;
  const na = ga.getAttribute("normal").array, nb = gb.getAttribute("normal").array;
  const pos = new Float32Array(pa.length + pb.length); pos.set(pa, 0); pos.set(pb, pa.length);
  const nor = new Float32Array(na.length + nb.length); nor.set(na, 0); nor.set(nb, na.length);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  return g;
}
