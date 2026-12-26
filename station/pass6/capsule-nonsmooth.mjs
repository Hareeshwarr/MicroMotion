/**
 * capsule-nonsmooth.mjs — exact coupled nonsmooth vibro-impact capsule integrator
 * and drive-frequency bifurcation / progression mapper.
 *
 * Coordinates
 *   x_m  internal-mass position (inertial frame)
 *   x_s  shell position (inertial frame)
 *   q = x_m - x_s   relative coordinate; one-sided bumper at q = g
 *
 * Internal force (acts +x on the internal mass, -x on the shell):
 *   F_int = F0 sin(2 pi f t + phi) - k q - c qdot - F_b
 *   F_b   = kb (q - g) + cb qdot      if q > g and kb (q - g) + cb qdot > 0   (compliant bumper)
 *         = 0                          otherwise (bumper cannot pull)
 *   Rigid-impact bumper (bumper.mode = "impact"): F_b = 0 and an instantaneous
 *   impact law qdot+ = -e qdot- is applied at the event q = g, qdot > 0.
 *
 * External force on the shell: mucosal friction F_fric(v_s), plus optional external contact.
 *
 * Exact equations of motion (Newton, inertial frame):
 *   m_i x_m'' =  F_int
 *   M   x_s'' = -F_int + F_fric + F_contact
 * Subtracting:
 *   x_s'' = (F_fric + F_contact - F_int) / M
 *   q''   = F_int / m_i - (F_fric + F_contact - F_int) / M
 *         = (1/m_i + 1/M) F_int - (F_fric + F_contact) / M
 *
 * NOTE on the Pass 1 §5.1 form  m_i q'' = F_0 sin(2 pi f t) - k q - c qdot - F_b:
 * that treats the shell as inertial (drops the coupling through x_s''). It is only
 * the M -> infinity limit. The live Capsule solver integrates the inertial pair
 * (x_m, x_s) and is therefore consistent with the coupled form above.
 *
 * Friction: asymmetric Coulomb-Stribeck, evaluated ONLY in slip (|v_s| > 0):
 *   v_s > 0:  F_fric = -muF_k(v) N,   muF_k(v) = muF_c + (muF_s - muF_c) exp(-(|v|/v_str)^d)
 *   v_s < 0:  F_fric = +muB_k(v) N
 * Stick (v_s = 0) is a separate MODE in which the friction force is the reaction
 *   F_fric = F_int - F_contact   (so that x_s'' = 0), valid while
 *   -muB_s N <= F_fric <= muF_s N.
 * There is no tanh regularisation anywhere.
 *
 * Integrator: classical RK4 inside each smooth mode, event detection by dense-output
 * sampling + bisection on exact zero crossings (v_s = 0, q = g, bumper force = 0,
 * stick breakaway margins). All arithmetic is Float64.
 */

export const SOLVER_VERSION = "capsule-nonsmooth/1.0.0";

/** Canonical LabConfig.family enum — copied verbatim from vault.js (Pass 5). */
export const FAMILIES = ["helical", "capsule", "swarm", "janus", "bubble", "acoustic", "gripper", "cilia", "shape-memory"];

/** Live Capsule defaults (s_Capsule_0: hz 20, force 65 mN, mu 0.28, stop 1500 N/m). SI units. */
export const CAPSULE_DEFAULTS = Object.freeze({
  mi: 0.003,            // kg
  M: 0.01,              // kg
  k: 48,                // N/m
  c: 0.22,              // N s/m
  F0: 0.065,            // N
  f: 20,                // Hz
  phase: 0,             // rad
  g: 0.0015,            // m, bumper gap
  bumper: Object.freeze({ mode: "compliant", kb: 1500, cb: 0.55, e: 1 }),
  friction: Object.freeze({
    muF: 0.28, muB: 0.28,          // kinetic
    muFs: null, muBs: null,        // static (null -> equal to kinetic)
    vStribeck: 0.001, stribeckExp: 1,
    normal: null,                  // null -> (mi + M) * gravity
  }),
  gravity: 9.81,
});

export function makeParams(over = {}) {
  const d = CAPSULE_DEFAULTS;
  const p = { ...d, ...over };
  p.bumper = { ...d.bumper, ...(over.bumper || {}) };
  p.friction = { ...d.friction, ...(over.friction || {}) };
  const fr = p.friction;
  if (fr.muFs == null) fr.muFs = fr.muF;
  if (fr.muBs == null) fr.muBs = fr.muB;
  if (fr.normal == null) fr.normal = (p.mi + p.M) * p.gravity;
  p.FsF = fr.muFs * fr.normal;   // max static friction resisting forward slip
  p.FsB = fr.muBs * fr.normal;   // max static friction resisting backward slip
  for (const key of ["mi", "M", "k", "f"]) if (!(p[key] > 0)) throw new RangeError("capsule param " + key + " must be > 0");
  if (!(p.g > 0)) throw new RangeError("bumper gap g must be > 0");
  if (!(p.bumper.e >= 0 && p.bumper.e <= 1)) throw new RangeError("restitution e must be in [0, 1]");
  return p;
}

/* ------------------------------------------------------------------ forces */

export function driveForce(p, t) {
  return p.F0 * Math.sin(2 * Math.PI * p.f * t + p.phase);
}

/** Bumper compression (positive = pushing). Compliant model only. */
export function bumperForce(p, q, qd) {
  // 1e-15 m tolerance: q computed as xm - xs can land 1 ulp above g after projection.
  if (p.bumper.mode !== "compliant" || q <= p.g + 1e-15) return 0;
  const F = p.bumper.kb * (q - p.g) + p.bumper.cb * qd;
  return F > 0 ? F : 0;
}

export function internalForce(p, t, q, qd) {
  return driveForce(p, t) - p.k * q - p.c * qd - bumperForce(p, q, qd);
}

function kineticMu(muK, muS, v, fr) {
  if (muS === muK) return muK;
  return muK + (muS - muK) * Math.exp(-Math.pow(Math.abs(v) / fr.vStribeck, fr.stribeckExp));
}

/** Slip friction force on the shell. vs must be non-zero. */
export function slipFriction(p, vs) {
  const fr = p.friction;
  if (vs > 0) return -kineticMu(fr.muF, fr.muFs, vs, fr) * fr.normal;
  if (vs < 0) return kineticMu(fr.muB, fr.muBs, vs, fr) * fr.normal;
  return 0;
}

/* ------------------------------------------------------------------ modes
 * state (relative solver):  y = [q, qd, xs, vs]
 * state (inertial solver):  z = [xm, vm, xs, vs]
 * mode: "slip+", "slip-", "stick"
 */

function relDeriv(p, t, y, mode, contactExt, out) {
  const q = y[0], qd = y[1], vs = y[3];
  const Fi = internalForce(p, t, q, qd);
  const Fc = contactExt ? contactExt(t, y[2], vs) : 0;
  let Ff;
  if (mode === "stick") Ff = Fi - Fc;            // reaction that holds x_s'' = 0
  else Ff = slipFriction(p, vs);
  out[0] = qd;
  out[1] = (1 / p.mi + 1 / p.M) * Fi - (Ff + Fc) / p.M;
  out[2] = mode === "stick" ? 0 : vs;
  out[3] = mode === "stick" ? 0 : (Ff + Fc - Fi) / p.M;
  return out;
}

function inertialDeriv(p, t, z, mode, contactExt, out) {
  const q = z[0] - z[2], qd = z[1] - z[3], vs = z[3];
  const Fi = internalForce(p, t, q, qd);
  const Fc = contactExt ? contactExt(t, z[2], vs) : 0;
  const Ff = mode === "stick" ? Fi - Fc : slipFriction(p, vs);
  out[0] = z[1];
  out[1] = Fi / p.mi;
  out[2] = mode === "stick" ? 0 : vs;
  out[3] = mode === "stick" ? 0 : (Ff + Fc - Fi) / p.M;
  return out;
}

const _k1 = new Float64Array(4), _k2 = new Float64Array(4), _k3 = new Float64Array(4), _k4 = new Float64Array(4);
const _tmp = new Float64Array(4);

function rk4(deriv, p, t, y, h, mode, contactExt, out) {
  deriv(p, t, y, mode, contactExt, _k1);
  for (let i = 0; i < 4; i++) _tmp[i] = y[i] + 0.5 * h * _k1[i];
  deriv(p, t + 0.5 * h, _tmp, mode, contactExt, _k2);
  for (let i = 0; i < 4; i++) _tmp[i] = y[i] + 0.5 * h * _k2[i];
  deriv(p, t + 0.5 * h, _tmp, mode, contactExt, _k3);
  for (let i = 0; i < 4; i++) _tmp[i] = y[i] + h * _k3[i];
  deriv(p, t + h, _tmp, mode, contactExt, _k4);
  for (let i = 0; i < 4; i++) out[i] = y[i] + (h / 6) * (_k1[i] + 2 * _k2[i] + 2 * _k3[i] + _k4[i]);
  return out;
}

/* ------------------------------------------------------------------ simulator */

/**
 * Event-driven simulator with a segmentation-invariant step grid.
 *
 * The integrator always advances on a fixed grid of dtMax steps (restarted after
 * every event). A query such as advanceTo(t*) that falls inside a grid step does
 * NOT cut the step: the grid step is completed and cached, and the state at t* is
 * read back from a cubic Hermite interpolant of that step. Consequently the
 * trajectory is a function of (params, dtMax) only, never of the output times.
 *
 * Canonical internal state is always the inertial pair S = [xm, vm, xs, vs].
 *   formulation "inertial": RK4 integrates S directly.
 *   formulation "relative": RK4 integrates Y = [q, qd, xs, vs]; S is recovered as
 *                           xm = xs + q, vm = vs + qd.
 * Both use algebraically identical physics, so they must agree to round-off.
 */
export function createCapsuleSim(options = {}) {
  const p = makeParams(options.params || {});
  const inertial = options.formulation === "inertial";
  const deriv = inertial ? inertialDeriv : relDeriv;
  const contactExt = options.contactExt || null;
  const dtMax = options.dtMax || Math.min(1 / 20000, 1 / (50 * p.f));
  const rigid = p.bumper.mode === "impact";
  const bisectIters = options.bisectIters || 56;
  const recordImpacts = options.recordImpacts !== false;
  const GAP_EPS = 1e-15;
  let impactGuard = false;          // true from an impact until the bodies separate
  const SEPARATION = 1e-12;         // m, well above round-off, far below any physical gap

  let S = new Float64Array(4);
  let t = 0;
  let mode = "stick";

  // cached grid segment [segT0, segT1] with start state segS0, end state segS1, mode segMode
  let segT0 = 0, segT1 = 0;
  const segS0 = new Float64Array(4), segS1 = new Float64Array(4);
  const segD0 = new Float64Array(4), segD1 = new Float64Array(4);
  let segMode = "stick";
  let gridNext = dtMax;       // next grid time
  let cacheValid = false;

  const stats = {
    steps: 0, events: 0, impacts: 0, stickEntries: 0, breakaways: 0, reversals: 0,
    bumperOn: 0, bumperOff: 0, zeroLengthEvents: 0,
    impactMomentumErrorMax: 0, impactLawErrorMax: 0,
  };
  const impacts = [];
  let stickTime = 0, slipTime = 0;

  const q = () => S[0] - S[2];
  const qd = () => S[1] - S[3];

  /* --- coordinate conversion between canonical S and integrator vector --- */
  const Y = new Float64Array(4);
  function toInteg(src, out) {
    if (inertial) { out.set(src); }
    else { out[0] = src[0] - src[2]; out[1] = src[1] - src[3]; out[2] = src[2]; out[3] = src[3]; }
    return out;
  }
  function fromInteg(src, out) {
    if (inertial) { out.set(src); }
    else { out[2] = src[2]; out[3] = src[3]; out[0] = src[0] + src[2]; out[1] = src[1] + src[3]; }
    if (mode === "stick") out[3] = 0;
    return out;
  }
  function qOfI(v) { return inertial ? v[0] - v[2] : v[0]; }
  function qdOfI(v) { return inertial ? v[1] - v[3] : v[1]; }
  function vsOfI(v) { return v[3]; }
  function xsOfI(v) { return v[2]; }

  const k1 = new Float64Array(4), k2 = new Float64Array(4), k3 = new Float64Array(4), k4 = new Float64Array(4), tmp = new Float64Array(4);
  /** RK4 step in integrator coordinates. */
  function rk4I(t0, y0, h, md, out) {
    deriv(p, t0, y0, md, contactExt, k1);
    for (let i = 0; i < 4; i++) tmp[i] = y0[i] + 0.5 * h * k1[i];
    deriv(p, t0 + 0.5 * h, tmp, md, contactExt, k2);
    for (let i = 0; i < 4; i++) tmp[i] = y0[i] + 0.5 * h * k2[i];
    deriv(p, t0 + 0.5 * h, tmp, md, contactExt, k3);
    for (let i = 0; i < 4; i++) tmp[i] = y0[i] + h * k3[i];
    deriv(p, t0 + h, tmp, md, contactExt, k4);
    for (let i = 0; i < 4; i++) out[i] = y0[i] + (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
    return out;
  }
  const ya = new Float64Array(4), yb = new Float64Array(4), Sa = new Float64Array(4);
  /** Advance canonical state S0 at time t0 by h in mode md; result in Sout. */
  function flow(t0, S0, h, md, Sout) {
    if (h === 0) { Sout.set(S0); return Sout; }
    toInteg(S0, ya);
    rk4I(t0, ya, h, md, yb);
    return fromIntegMode(yb, Sout, md);
  }
  function fromIntegMode(src, out, md) {
    if (inertial) { out.set(src); }
    else { out[2] = src[2]; out[3] = src[3]; out[0] = src[0] + src[2]; out[1] = src[1] + src[3]; }
    if (md === "stick") out[3] = 0;
    return out;
  }

  /* --- events --- */
  function eventList(tt, Sc, md, out) {
    out.length = 0;
    const qq = Sc[0] - Sc[2], qqd = Sc[1] - Sc[3], vs = Sc[3];
    if (md === "slip+" || md === "slip-") out.push(["vs0", vs]);
    // Post-impact re-entry guard: after a reflection qdot < 0, so the surface is
    // being left; do not re-arm impact detection until q has separated by more
    // than the round-off band (prevents Zeno-like re-triggering at q = g).
    if (rigid && !(impactGuard && qqd <= 0)) out.push(["impact", qq - p.g]);
    else if (p.bumper.mode === "compliant") {
      out.push(["gap", qq - p.g]);
      if (qq > p.g) {
        const F = p.bumper.kb * (qq - p.g) + p.bumper.cb * qqd;
        if (F > 0) out.push(["bumperForce0", F]);
      }
    }
    if (md === "stick") {
      const Fi = internalForce(p, tt, qq, qqd);
      const Fc = contactExt ? contactExt(tt, Sc[2], 0) : 0;
      const hold = Fi - Fc;
      out.push(["breakForward", hold + p.FsF]);
      out.push(["breakBackward", p.FsB - hold]);
    }
    return out;
  }
  function signChange(name, a, b) {
    if ((name === "gap" || name === "impact") && Math.abs(a) <= GAP_EPS) return false;
    if (a === 0) {
      if (name === "breakForward" || name === "breakBackward") return b < 0;
      return false;
    }
    if (b === 0) return true;
    return (a > 0) !== (b > 0);
  }
  const e0 = [], e1 = [];
  function anyCross(tt0, S0, h, md) {
    eventList(tt0, S0, md, e0);
    const start = e0.map((e) => [e[0], e[1]]);
    flow(tt0, S0, h, md, Sa);
    eventList(tt0 + h, Sa, md, e1);
    for (const [n, a] of start) {
      const f = e1.find((e) => e[0] === n);
      if (f && signChange(n, a, f[1])) return true;
    }
    return false;
  }
  /** Assumes a crossing exists in (0, h]. Returns [dt, name]. */
  function locate(tt0, S0, h, md) {
    let lo = 0, hi = h;
    // probe interior first for crossings hidden at the end
    if (!anyCross(tt0, S0, h, md)) {
      for (const fr of [0.25, 0.5, 0.75]) { if (anyCross(tt0, S0, h * fr, md)) { hi = h * fr; break; } }
    }
    for (let it = 0; it < bisectIters; it++) {
      const mid = 0.5 * (lo + hi);
      if (anyCross(tt0, S0, mid, md)) hi = mid; else lo = mid;
    }
    eventList(tt0, S0, md, e0);
    const start = e0.map((e) => [e[0], e[1]]);
    flow(tt0, S0, hi, md, Sa);
    eventList(tt0 + hi, Sa, md, e1);
    let best = null, bestScore = Infinity;
    for (const [n, a] of start) {
      const f = e1.find((e) => e[0] === n);
      if (!f) continue;
      const score = signChange(n, a, f[1]) ? Math.abs(f[1]) : Math.abs(f[1]) + 1e300;
      if (score < bestScore) { bestScore = score; best = n; }
    }
    if (best === null) {
      for (const [n, a] of start) { const f = e1.find((e) => e[0] === n); if (f && Math.abs(f[1]) < bestScore) { bestScore = Math.abs(f[1]); best = n; } }
    }
    return [hi, best];
  }

  function momentumOf(Sc) { return p.mi * Sc[1] + p.M * Sc[3]; }

  function decideFromRest(tt, Sc) {
    const Fi = internalForce(p, tt, Sc[0] - Sc[2], Sc[1] - Sc[3]);
    const Fc = contactExt ? contactExt(tt, Sc[2], 0) : 0;
    const drive = Fc - Fi;
    if (drive > p.FsF) return "slip+";
    if (drive < -p.FsB) return "slip-";
    return "stick";
  }

  /** Apply event at time tt with state S (modified in place). Returns true if state/mode changed. */
  function handleEvent(name, tt) {
    stats.events++;
    if (name === "vs0") {
      S[3] = 0;
      const next = decideFromRest(tt, S);
      if (next === "stick") { mode = "stick"; stats.stickEntries++; }
      else { stats.reversals++; mode = next; }
      return;
    }
    if (name === "impact") {
      S[0] = S[2] + p.g;
      const rel = S[1] - S[3];
      if (rel > 0) {
        const P0 = momentumOf(S);
        const lambda = (1 + p.bumper.e) * rel / (1 / p.mi + 1 / p.M);
        const vsBefore = S[3];
        S[1] -= lambda / p.mi;
        S[3] += lambda / p.M;
        stats.impacts++;
        impactGuard = true;
        const perr = Math.abs(momentumOf(S) - P0);
        const lerr = Math.abs((S[1] - S[3]) + p.bumper.e * rel);
        if (perr > stats.impactMomentumErrorMax) stats.impactMomentumErrorMax = perr;
        if (lerr > stats.impactLawErrorMax) stats.impactLawErrorMax = lerr;
        if (recordImpacts) impacts.push({ t: tt, vApproach: rel, vSeparation: S[1] - S[3], vsBefore, impulse: lambda });
        if (mode === "stick") mode = decideFromRest(tt, S);
        else mode = S[3] > 0 ? "slip+" : S[3] < 0 ? "slip-" : decideFromRest(tt, S);
      }
      return;
    }
    if (name === "breakForward") { mode = "slip+"; stats.breakaways++; return; }
    if (name === "breakBackward") { mode = "slip-"; stats.breakaways++; return; }
    if (name === "gap") {
      const entering = (S[1] - S[3]) > 0;
      S[0] = S[2] + p.g;
      if (entering) stats.bumperOn++; else stats.bumperOff++;
      return;
    }
    if (name === "bumperForce0") { stats.bumperOff++; return; }
  }

  function derivCanonical(tt, Sc, md, outS) {
    toInteg(Sc, ya);
    deriv(p, tt, ya, md, contactExt, tmp);
    // convert derivative: inertial [vm, am, vs, as]; relative [qd, qdd, vs, as]
    if (inertial) outS.set(tmp);
    else { outS[2] = tmp[2]; outS[3] = tmp[3]; outS[0] = tmp[0] + tmp[2]; outS[1] = tmp[1] + tmp[3]; }
    if (md === "stick") outS[3] = 0;
    return outS;
  }

  /** Take one grid segment starting at current (t, S). */
  function takeSegment() {
    const hGrid = gridNext - t;
    const h = hGrid > 0 ? hGrid : dtMax;
    segT0 = t; segS0.set(S); segMode = mode;
    let hEnd = h;
    let evName = null;
    stats.steps++;
    if (anyCross(t, S, h, mode) || hiddenCross(t, S, h, mode)) {
      const [dt, name] = locate(t, S, h, mode);
      hEnd = dt; evName = name;
    }
    flow(t, S, hEnd, mode, S);
    const tNew = t + hEnd;
    if (evName !== null) {
      handleEvent(evName, tNew);
      gridNext = tNew + dtMax;       // restart grid after an event
    } else {
      if (rigid && q() > p.g && qd() > 0) handleEvent("impact", tNew);
      gridNext = gridNext + dtMax;
      if (gridNext <= tNew) gridNext = tNew + dtMax;
    }
    if (segMode === "stick") stickTime += tNew - t; else slipTime += tNew - t;
    t = tNew;
    if (impactGuard && q() < p.g - SEPARATION) impactGuard = false;
    // progress guard: an event located at zero distance must not stall time
    if (!(t > segT0) && evName !== null) {
      // Zero-distance event (round-off re-entry): force a minimal forward step so
      // simulation time strictly increases.
      stats.zeroLengthEvents++;
      const hNudge = dtMax * 1e-6;
      flow(t, S, hNudge, mode, S);
      t += hNudge;
      gridNext = t + dtMax;
    }
    segT1 = t; segS1.set(S);
    derivCanonical(segT0, segS0, segMode, segD0);
    derivCanonical(segT1, segS1, segMode, segD1);
    cacheValid = true;
  }
  function hiddenCross(tt0, S0, h, md) {
    for (const fr of [0.25, 0.5, 0.75]) if (anyCross(tt0, S0, h * fr, md)) return true;
    return false;
  }

  /** State at time tt inside cached segment, cubic Hermite. */
  const outQ = new Float64Array(4);
  function evalCache(tt, out) {
    const h = segT1 - segT0;
    if (!(h > 0) || tt >= segT1) { out.set(segS1); return out; }
    if (tt <= segT0) { out.set(segS0); return out; }
    const th = (tt - segT0) / h;
    const h00 = 2 * th ** 3 - 3 * th ** 2 + 1, h10 = th ** 3 - 2 * th ** 2 + th;
    const h01 = -2 * th ** 3 + 3 * th ** 2, h11 = th ** 3 - th ** 2;
    for (let i = 0; i < 4; i++) out[i] = h00 * segS0[i] + h * h10 * segD0[i] + h01 * segS1[i] + h * h11 * segD1[i];
    if (segMode === "stick") out[3] = 0;
    return out;
  }

  /** Advance internal grid until it reaches or passes tEnd; does not expose interpolation. */
  function advanceGridTo(tEnd) {
    let guard = 0;
    while (t < tEnd) {
      takeSegment();
      if (++guard > 1e8) throw new Error("advance guard exceeded");
    }
  }

  // public time may lag internal grid time when queries fall inside a segment
  let tPub = 0;
  const Spub = new Float64Array(4);

  function syncPublic(tt) {
    if (cacheValid && tt < t && tt >= segT0) evalCache(tt, Spub);
    else Spub.set(S);
    tPub = tt;
  }

  function advanceTo(tEnd) {
    if (tEnd <= tPub) return api;
    // ensure grid has passed tEnd
    let guard = 0;
    const maxSegments = 1e7;
    while (!(cacheValid && segT1 >= tEnd) && t < tEnd) {
      takeSegment();
      if (++guard > maxSegments) throw new Error("capsule integrator exceeded " + maxSegments + " segments before t=" + tEnd + " (t=" + t + ")");
    }
    if (t < tEnd) { // tEnd inside last segment? then grid already beyond
    }
    syncPublic(tEnd);
    return api;
  }

  function setState(init = {}) {
    const xs = init.xs || 0, vs = init.vs || 0;
    S[2] = xs; S[3] = vs; S[0] = xs + (init.q || 0); S[1] = vs + (init.qd || 0);
    t = init.t || 0;
    mode = vs > 0 ? "slip+" : vs < 0 ? "slip-" : decideFromRest(t, S);
    if (mode === "stick") S[3] = 0;
    gridNext = t + dtMax;
    cacheValid = false;
    impactGuard = false;
    tPub = t; Spub.set(S);
    return api;
  }

  function sample() {
    const Sc = Spub;
    const qq = Sc[0] - Sc[2];
    return {
      t: tPub, q: qq, qd: Sc[1] - Sc[3], xs: Sc[2], vs: Sc[3], xm: Sc[0], vm: Sc[1],
      mode: (cacheValid && tPub < t && tPub >= segT0) ? segMode : mode,
      Fint: internalForce(p, tPub, qq, Sc[1] - Sc[3]), Fb: bumperForce(p, qq, Sc[1] - Sc[3]),
    };
  }

  function run(duration, sampleRate = 250) {
    const samples = [sample()];
    const t0 = tPub;
    const n = Math.round(duration * sampleRate);
    for (let i = 1; i <= n; i++) {
      advanceTo(t0 + i / sampleRate);
      samples.push(sample());
    }
    return samples;
  }

  const api = {
    params: p, formulation: inertial ? "inertial" : "relative", dtMax,
    setState, advanceTo, run, sample,
    get t() { return tPub; },
    get mode() { return (cacheValid && tPub < t && tPub >= segT0) ? segMode : mode; },
    get state() { const s = sample(); return { t: s.t, xm: s.xm, vm: s.vm, xs: s.xs, vs: s.vs, q: s.q, qd: s.qd }; },
    /** Exact grid state (no interpolation), for checkpoints. */
    gridState() { return { t, S: Float64Array.from(S), mode }; },
    momentum() { return p.mi * Spub[1] + p.M * Spub[3]; },
    kinetic() { return 0.5 * p.mi * Spub[1] ** 2 + 0.5 * p.M * Spub[3] ** 2; },
    stats, impacts,
    get stickDuty() { return stickTime + slipTime > 0 ? stickTime / (stickTime + slipTime) : 0; },
    resetDuty() { stickTime = 0; slipTime = 0; },
    isFinite() { return Number.isFinite(t) && S.every(Number.isFinite); },
    snapshot() { return { state: Float64Array.from([t, S[0], S[1], S[2], S[3]]), mode, gridNext }; },
    restore(snap) {
      t = snap.state[0]; S.set(snap.state.subarray(1, 5)); mode = snap.mode;
      gridNext = snap.gridNext ?? t + dtMax; cacheValid = false; tPub = t; Spub.set(S);
    },
  };
  setState({});
  return api;
}

/** Convenience: run and return samples. */
export function simulateCapsule(params = {}, duration = 5, sampleRate = 250, options = {}) {
  const sim = createCapsuleSim({ ...options, params });
  if (options.initial) sim.setState(options.initial);
  const samples = sim.run(duration, sampleRate);
  return { samples, sim };
}

/* ------------------------------------------------------------------ bifurcation map */

function clusterCount(values, tol) {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  let clusters = 1;
  for (let i = 1; i < s.length; i++) if (s[i] - s[i - 1] > tol) clusters++;
  return clusters;
}

function detectPeriod(seq, tol) {
  // smallest p in 1..8 such that seq[n+p] == seq[n] for the tail; else 0 (irregular / high period)
  const n = seq.length;
  for (let per = 1; per <= 8; per++) {
    let ok = true;
    for (let i = Math.floor(n / 2); i + per < n; i++) {
      if (Math.abs(seq[i + per] - seq[i]) > tol) { ok = false; break; }
    }
    if (ok) return per;
  }
  return 0;
}

/**
 * Drive-frequency sweep.
 * options: { params, fMin=5, fMax=60, fStep=0.5, transientPeriods=60, measurePeriods=40,
 *            sampleRate=0 (none), stickVelocity=1e-5 (m/s), dtMax }
 * Returns array of rows plus metadata.
 */
export function runBifurcationSweep(options = {}) {
  const base = options.params || {};
  const fMin = options.fMin ?? 5, fMax = options.fMax ?? 60, fStep = options.fStep ?? 0.5;
  const transientPeriods = options.transientPeriods ?? 60;
  const measurePeriods = options.measurePeriods ?? 40;
  const vStick = options.stickVelocity ?? 1e-5;
  const rows = [];
  for (let f = fMin; f <= fMax + 1e-9; f += fStep) {
    const fr = Math.round(f * 1e9) / 1e9;
    rows.push(analyseFrequency(base, fr, { transientPeriods, measurePeriods, vStick, dtMax: options.dtMax, carry: options.carry }));
  }
  return {
    schema: "micromotion.bifurcation/1",
    solver: SOLVER_VERSION,
    fMin, fMax, fStep, transientPeriods, measurePeriods,
    rows,
  };
}

export function analyseFrequency(baseParams, f, opt = {}) {
  const transientPeriods = opt.transientPeriods ?? 60;
  const measurePeriods = opt.measurePeriods ?? 40;
  const vStick = opt.stickVelocity ?? 1e-5;
  const p = { ...baseParams, f };
  const sim = createCapsuleSim({ params: p, dtMax: opt.dtMax });
  const T = 1 / f;
  // warm-up
  sim.advanceTo(transientPeriods * T);
  sim.resetDuty();
  const impactStart = sim.impacts.length;
  const xs0 = sim.state.xs;
  const t0 = sim.t;
  const strobe = [];
  const strobeQ = [];
  for (let n = 1; n <= measurePeriods; n++) {
    sim.advanceTo(t0 + n * T);
    strobe.push(sim.state.vs);
    strobeQ.push(sim.state.q);
  }
  const xs1 = sim.state.xs;
  const vMean = (xs1 - xs0) / (sim.t - t0);
  const scale = Math.max(1e-9, ...strobe.map(Math.abs), 1e-6);
  const tol = 1e-4 * scale + 1e-12;
  const period = detectPeriod(strobe, tol);
  const clusters = clusterCount(strobe.slice(Math.floor(strobe.length / 2)), tol * 10);
  const impactV = sim.impacts.slice(impactStart).map((e) => e.vApproach);
  let direction;
  if (Math.abs(vMean) < vStick) direction = "stick";
  else direction = vMean > 0 ? "forward" : "reversal";
  let regime = direction;
  let periodicity = period === 1 ? "period-1" : period === 2 ? "period-2" : period > 2 ? "period-" + period : "irregular";
  if (direction !== "stick" && period !== 1) regime = "period-doubling / irregular";
  return {
    f, vMean, direction, regime, periodicity, period, clusters,
    impactVelocities: impactV,
    impactsPerPeriod: impactV.length / measurePeriods,
    poincare: strobe,
    poincareQ: strobeQ,
    stickDuty: sim.stickDuty,
    netDisplacement: xs1 - xs0,
  };
}

/* ------------------------------------------------------------------ LabConfig adapter */

/** Build a vault-compatible LabConfig (micromotion.labconfig/1) for a capsule run. */
export function capsuleLabConfig(params = {}, seed = 8388) {
  const p = makeParams(params);
  return {
    schema: "micromotion.labconfig/1",
    module: "Capsule",
    family: "capsule",
    parameters: {
      internalMassKg: p.mi,            // vault UNITS has no kg; plain numbers are SI
      shellMassKg: p.M,
      spring: { value: p.k, unit: "N/m" },
      damperNsPerM: p.c,             // vault UNITS has no N s/m
      driveForce: { value: p.F0, unit: "N" },
      driveFrequency: { value: p.f, unit: "Hz" },
      bumperGap: { value: p.g, unit: "m" },
      bumperStiffness: { value: p.bumper.kb, unit: "N/m" },
      bumperDampingNsPerM: p.bumper.cb,
      restitution: p.bumper.e,
      bumperMode: p.bumper.mode,
      muForward: p.friction.muF,
      muBackward: p.friction.muB,
    },
    environment: { medium: "mucosa (dry friction model)", boundary: "one-sided bumper" },
    solver: { name: "capsule-nonsmooth", version: SOLVER_VERSION, stepRateHz: Math.round(1 / Math.min(1 / 20000, 1 / (50 * p.f))), integrator: "RK4 + event bisection", precision: "float64" },
    seed: { algorithm: "xoshiro128**", value: seed >>> 0 },
    faults: [],
  };
}
