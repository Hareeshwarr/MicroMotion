/**
 * endoscope-bridge.mjs — virtual endoscope / microscope picture-in-picture
 * -> Video tracker (Tracker) ground-truth bridge, with live fault injection.
 *
 * Purpose: render synthetic camera frames of the capsule in the lumen with an
 * exact marker position, package them with (x, y, mmPerPx) metadata, and let
 * Tracker / Bench be tested against known truth. Faults (freeze, glare, blur,
 * noise, occlusion) can be injected mid-run to test tracker QC and the
 * Challenge "Test a freeze" replay.
 *
 * Frames are plain objects: { width, height, data: Uint8ClampedArray (RGBA), meta }.
 * Pure JS, no DOM, so it runs in Node, workers and the browser.
 *
 * Wiring:
 *   Pass 6 physics-worker frames -> renderEndoscopeFrame({ xsMm }) via decode.
 *   Pass 6 sim-overlay.mjs       -> trackerTrajectoryFromTruth() gives { t, x } in mm.
 *   Pass 5 bridge.js v2          -> legacy { kind: "tracks" } payload for Bench.
 *
 * Tracker calibration: the live Tracker computes scale = length / (dx^2 + dy^2)
 * and pos = ((p - a) . (b - a)) * scale. Because the dot product carries px^2,
 * this equals the projected distance times length / |b - a|, i.e. mm. Correct.
 */

export const FAULT_TYPES = Object.freeze(["freeze", "glare", "blur", "noise", "occlusion"]);

/* ------------------------------------------------------------ RNG */

function splitmix32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x9e3779b9) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 16), 0x21f0aaad);
    t = Math.imul(t ^ (t >>> 15), 0x735a2d97);
    return ((t ^ (t >>> 15)) >>> 0) / 4294967296;
  };
}

function gaussian(rng) {
  let u = 0, v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/* ------------------------------------------------------------ frames */

export function createFrame(width, height, fill = [0, 0, 0, 255], meta = {}) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = fill[0]; data[i * 4 + 1] = fill[1]; data[i * 4 + 2] = fill[2]; data[i * 4 + 3] = fill[3] ?? 255;
  }
  return { width, height, data, meta: { ...meta } };
}

export function cloneFrame(frame) {
  return { width: frame.width, height: frame.height, data: new Uint8ClampedArray(frame.data), meta: { ...frame.meta } };
}

function px(frame, x, y) { return (y * frame.width + x) * 4; }

/**
 * Render a synthetic endoscope frame.
 * options:
 *   width, height       pixels (default 320 x 240)
 *   mmPerPx             calibration (default 0.05 mm/px)
 *   xsMm                capsule shell position along the lumen axis (mm)
 *   originMm            lumen position that maps to image x = width / 2 at xs = 0
 *   markerRadiusPx      marker radius (default 7)
 *   t, frameIndex       timing metadata
 *   lumenTint           mucosa base colour
 * The marker is a bright disc on the capsule; its centre is the ground truth.
 */
export function renderEndoscopeFrame(options = {}) {
  const width = options.width ?? 320;
  const height = options.height ?? 240;
  const mmPerPx = options.mmPerPx ?? 0.05;
  const xsMm = options.xsMm ?? 0;
  const originMm = options.originMm ?? 0;
  const r = options.markerRadiusPx ?? 7;
  const tint = options.lumenTint ?? [122, 62, 64];
  const frame = createFrame(width, height, [...tint, 255]);
  const cx0 = width / 2, cy = height / 2 + (options.lateralPx ?? 0);
  const mx = cx0 + (xsMm - originMm) / mmPerPx;
  // mucosa texture: soft longitudinal shading, deterministic
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const o = px(frame, x, y);
      const vign = 1 - 0.35 * Math.hypot((x - cx0) / width, (y - cy) / height);
      const fold = 6 * Math.sin(y * 0.21) + 4 * Math.sin(x * 0.07 + y * 0.03);
      frame.data[o] = tint[0] * vign + fold;
      frame.data[o + 1] = tint[1] * vign + fold * 0.6;
      frame.data[o + 2] = tint[2] * vign + fold * 0.6;
    }
  }
  // capsule body: dark rounded rectangle around the marker
  const halfLen = options.capsuleHalfLengthPx ?? 46, halfH = options.capsuleHalfHeightPx ?? 18;
  for (let y = Math.max(0, Math.floor(cy - halfH)); y < Math.min(height, Math.ceil(cy + halfH)); y++) {
    for (let x = Math.max(0, Math.floor(mx - halfLen)); x < Math.min(width, Math.ceil(mx + halfLen)); x++) {
      const dx = Math.max(0, Math.abs(x - mx) - (halfLen - halfH));
      const dy = y - cy;
      if (dx * dx + dy * dy <= halfH * halfH) {
        const o = px(frame, x, y);
        const shade = 70 + 40 * (1 - Math.abs(dy) / halfH);
        frame.data[o] = shade; frame.data[o + 1] = shade + 4; frame.data[o + 2] = shade + 8;
      }
    }
  }
  // marker disc with 1 px antialiased edge
  for (let y = Math.max(0, Math.floor(cy - r - 1)); y < Math.min(height, Math.ceil(cy + r + 2)); y++) {
    for (let x = Math.max(0, Math.floor(mx - r - 1)); x < Math.min(width, Math.ceil(mx + r + 2)); x++) {
      const d = Math.hypot(x - mx, y - cy);
      const a = Math.max(0, Math.min(1, r + 0.5 - d));
      if (a <= 0) continue;
      const o = px(frame, x, y);
      frame.data[o] = frame.data[o] * (1 - a) + 245 * a;
      frame.data[o + 1] = frame.data[o + 1] * (1 - a) + 240 * a;
      frame.data[o + 2] = frame.data[o + 2] * (1 - a) + 120 * a;
    }
  }
  frame.meta = {
    t: options.t ?? 0,
    frameIndex: options.frameIndex ?? 0,
    x: mx, y: cy,
    mmPerPx,
    xsMm,
    markerRadiusPx: r,
    width, height,
    source: "virtual-endoscope",
    faults: [],
  };
  return frame;
}

/* ------------------------------------------------------------ faults */

function roiOf(frame, fault, fallbackRadius) {
  if (fault.roi) return { ...fault.roi };
  const r = fault.radius ?? fallbackRadius;
  return { x: (fault.x ?? frame.meta.x) - r, y: (fault.y ?? frame.meta.y) - r, w: 2 * r, h: 2 * r };
}

function inRect(x, y, roi) { return x >= roi.x && x < roi.x + roi.w && y >= roi.y && y < roi.y + roi.h; }

/**
 * Apply a fault to a frame. Returns a NEW frame (input is not mutated),
 * except that the returned frame shares nothing with the input.
 *
 * fault: { type, ...params }
 *   freeze     holds the stale frame: returns the previous emitted frame
 *              (state.lastGood), with meta.frozen = true.
 *   glare      local specular saturation: ROI pixels -> 255 (default ROI around marker).
 *   blur       horizontal motion blur over length px (default 9).
 *   noise      additive Gaussian sensor noise, sigma in 8-bit levels (default 12), seeded.
 *   occlusion  bubble/mucus mask over the marker region (default), opaque.
 *
 * state: optional object persisted across calls: { lastGood, seed }.
 * The bridge object returned by createEndoscopeBridge keeps this state itself.
 */
export function applyFault(frame, fault, state = {}) {
  if (!fault || !FAULT_TYPES.includes(fault.type)) throw new RangeError("unknown fault " + (fault && fault.type));
  let out;
  switch (fault.type) {
    case "freeze": {
      const src = state.lastGood ?? frame;
      out = cloneFrame(src);
      out.meta.frozen = true;
      out.meta.requestedT = frame.meta.t;
      out.meta.requestedFrameIndex = frame.meta.frameIndex;
      break;
    }
    case "glare": {
      out = cloneFrame(frame);
      const roi = roiOf(frame, fault, (frame.meta.markerRadiusPx ?? 7) * 2.5);
      const cx = roi.x + roi.w / 2, cy = roi.y + roi.h / 2;
      const rx = roi.w / 2, ry = roi.h / 2;
      for (let y = Math.max(0, Math.floor(roi.y)); y < Math.min(frame.height, Math.ceil(roi.y + roi.h)); y++) {
        for (let x = Math.max(0, Math.floor(roi.x)); x < Math.min(frame.width, Math.ceil(roi.x + roi.w)); x++) {
          const e = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;
          if (e > 1) continue;
          const o = px(frame, x, y);
          if (fault.soft && e > 0.6) {
            const a = (1 - e) / 0.4;
            for (let c = 0; c < 3; c++) out.data[o + c] = out.data[o + c] * (1 - a) + 255 * a;
          } else {
            out.data[o] = 255; out.data[o + 1] = 255; out.data[o + 2] = 255;
          }
        }
      }
      out.meta.glareRoi = roi;
      break;
    }
    case "blur": {
      out = cloneFrame(frame);
      const len = Math.max(1, Math.round(fault.length ?? 9));
      const half = Math.floor(len / 2);
      const vertical = fault.direction === "vertical";
      for (let y = 0; y < frame.height; y++) {
        for (let x = 0; x < frame.width; x++) {
          let sr = 0, sg = 0, sb = 0, n = 0;
          for (let k = -half; k <= half; k++) {
            const xx = vertical ? x : Math.min(frame.width - 1, Math.max(0, x + k));
            const yy = vertical ? Math.min(frame.height - 1, Math.max(0, y + k)) : y;
            const o = px(frame, xx, yy);
            sr += frame.data[o]; sg += frame.data[o + 1]; sb += frame.data[o + 2]; n++;
          }
          const o = px(frame, x, y);
          out.data[o] = sr / n; out.data[o + 1] = sg / n; out.data[o + 2] = sb / n;
        }
      }
      break;
    }
    case "noise": {
      out = cloneFrame(frame);
      const sigma = fault.sigma ?? 12;
      const rng = splitmix32(((fault.seed ?? state.seed ?? 8388) + (frame.meta.frameIndex ?? 0) * 7919) >>> 0);
      for (let i = 0; i < frame.width * frame.height; i++) {
        const o = i * 4;
        const g = gaussian(rng) * sigma; // shared luminance noise
        for (let c = 0; c < 3; c++) out.data[o + c] = frame.data[o + c] + g + gaussian(rng) * sigma * 0.3;
      }
      break;
    }
    case "occlusion": {
      out = cloneFrame(frame);
      const r = fault.radius ?? (frame.meta.markerRadiusPx ?? 7) * 1.8;
      const cx = fault.x ?? frame.meta.x, cy = fault.y ?? frame.meta.y;
      const colour = fault.kind === "mucus" ? [196, 184, 150] : [214, 222, 226]; // bubble: pale, mucus: tan
      for (let y = Math.max(0, Math.floor(cy - r - 1)); y < Math.min(frame.height, Math.ceil(cy + r + 1)); y++) {
        for (let x = Math.max(0, Math.floor(cx - r - 1)); x < Math.min(frame.width, Math.ceil(cx + r + 1)); x++) {
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
          if (d > r) continue;
          const o = px(frame, x, y);
          const rim = d > r - 1.5 ? 0.8 : 1;
          out.data[o] = colour[0] * rim; out.data[o + 1] = colour[1] * rim; out.data[o + 2] = colour[2] * rim;
        }
      }
      out.meta.occlusion = { x: cx, y: cy, radius: r, kind: fault.kind ?? "bubble" };
      break;
    }
  }
  out.meta.faults = [...(frame.meta.faults ?? []), fault.type];
  if (fault.type !== "freeze") state.lastGood = cloneFrame(out);
  return out;
}

/* ------------------------------------------------------------ tracker bridge */

/**
 * Centroid of marker pixels. The marker is yellow (high R and G, low B), so the
 * detector requires R - B > 60. That rejects specular glare (white, R ~ B) and
 * bubble / mucus occluders (pale or tan, low R - B), which a plain brightness
 * threshold would mistake for the marker.
 */
export function detectMarker(frame, threshold = 190) {
  let sx = 0, sy = 0, n = 0;
  for (let y = 0; y < frame.height; y++) {
    for (let x = 0; x < frame.width; x++) {
      const o = px(frame, x, y);
      const r = frame.data[o], g = frame.data[o + 1], b = frame.data[o + 2];
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      if (l > threshold * 0.8 && r > 170 && g > 160 && r - b > 60) { sx += x + 0.5; sy += y + 0.5; n++; }
    }
  }
  return n ? { x: sx / n, y: sy / n, pixels: n } : null;
}

/** Tracker calibration inputs for a segment of segmentPx pixels: the length to type into Tracker. */
export function trackerCalibration(mmPerPx, segmentPx) {
  const lengthMm = mmPerPx * segmentPx;
  // Reproduce the live Tracker formula for a horizontal segment.
  const scale = lengthMm / (segmentPx * segmentPx);
  return { mmPerPx, segmentPx, lengthMm, liveScale: scale, recoveredMmPerPx: scale * segmentPx };
}

/** Convert ground-truth metadata frames to a { t, x } trajectory in mm for sim-overlay.mjs. */
export function trackerTrajectoryFromTruth(frames, referenceMm = 0) {
  return {
    t: frames.map((f) => f.meta.t),
    x: frames.map((f) => (f.meta.x - f.width / 2) * f.meta.mmPerPx + referenceMm),
  };
}

/** Legacy Tracker -> Bench payload shape ({ kind: "tracks" }) via bridge sendLegacy. */
export function toTrackerTracksMessage(id, frames, fps) {
  return {
    kind: "tracks",
    id: String(id).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64) || "virtual",
    fps,
    tracks: frames.map((f) => ({ t: f.meta.t, x: (f.meta.x - f.width / 2) * f.meta.mmPerPx, y: (f.meta.y - f.height / 2) * f.meta.mmPerPx })),
  };
}

/**
 * createEndoscopeBridge(options)
 * Produces frames on demand, applies scheduled faults, and packages each frame
 * with ground-truth metadata for Tracker.
 */
export function createEndoscopeBridge(options = {}) {
  const state = { lastGood: null, seed: options.seed ?? 8388 };
  const schedule = []; // { fromT, toT, fault }
  let index = 0;
  const captured = [];

  function scheduleFault(fromT, toT, fault) {
    if (!FAULT_TYPES.includes(fault.type)) throw new RangeError("unknown fault " + fault.type);
    schedule.push({ fromT, toT, fault });
  }

  function capture(sample) {
    const clean = renderEndoscopeFrame({ ...options, ...sample, frameIndex: index });
    let out = clean;
    const active = schedule.filter((s) => clean.meta.t >= s.fromT && clean.meta.t < s.toT);
    for (const s of active) out = applyFault(out, s.fault, state);
    if (!active.some((s) => s.fault.type === "freeze")) state.lastGood = cloneFrame(out);
    const packaged = {
      frame: out,
      clean,
      truth: { t: clean.meta.t, x: clean.meta.x, y: clean.meta.y, mmPerPx: clean.meta.mmPerPx, xsMm: clean.meta.xsMm },
      faults: active.map((s) => s.fault.type),
    };
    captured.push(packaged);
    index++;
    return packaged;
  }

  return {
    capture,
    scheduleFault,
    clearFaults() { schedule.length = 0; },
    get frames() { return captured; },
    reset() { captured.length = 0; index = 0; state.lastGood = null; schedule.length = 0; },
  };
}
