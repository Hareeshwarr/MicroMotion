/*!
 * MicroMotion sensory.mjs — opt-in procedural Web Audio cues + mobile haptics
 * Pass 8, 26 December 2026.
 *
 * Rules:
 *   - muted by default (sound: false, haptics: false); nothing is constructed until the user opts in
 *   - zero autoplay: the AudioContext is created lazily inside a user-gesture call to enable()
 *   - reducedMotion: true silences every cue and suppresses haptics
 *   - clean no-op when Web Audio or navigator.vibrate is missing (Node, iOS Safari, desktop)
 *
 * Bridge v2: sensory.set { sound, haptics } and a11y.set { reducedMotion } from the shell;
 * tools report cue { kind, intensity } which the shell routes through handleCue().
 */

export const SENSORY_VERSION = "sensory/1.0.0";

export function createSensory(options = {}) {
  const g = options.global ?? globalThis;
  const state = {
    sound: options.sound === true,
    haptics: options.haptics === true,
    reducedMotion: options.reducedMotion === true,
    volume: clamp01(options.volume ?? 0.25),
  };
  let ctx = null;
  const log = []; // last events, for tests and diagnostics

  function clamp01(x) { return Math.min(1, Math.max(0, Number.isFinite(x) ? x : 0)); }

  function audioAvailable() {
    return typeof (g.AudioContext ?? g.webkitAudioContext) === "function";
  }

  /** Call from a click/keydown handler. Creates/resumes the context only if sound is opted in. */
  async function enable({ sound = true, haptics = state.haptics } = {}) {
    state.sound = !!sound;
    state.haptics = !!haptics;
    if (state.sound && !state.reducedMotion && audioAvailable()) {
      if (!ctx) { const AC = g.AudioContext ?? g.webkitAudioContext; ctx = new AC(); }
      if (ctx.state === "suspended" && typeof ctx.resume === "function") { try { await ctx.resume(); } catch { /* ignore */ } }
    }
    return status();
  }

  function mute() { state.sound = false; state.haptics = false; return status(); }

  function applyBridgeMessage(msg) {
    if (!msg || typeof msg !== "object") return false;
    const p = msg.payload && typeof msg.payload === "object" ? msg.payload : msg;
    let changed = false;
    if (msg.kind === "sensory.set" || msg.kind === "prefs.set" || msg.kind === undefined) {
      if (typeof p.sound === "boolean") { state.sound = p.sound; changed = true; }
      if (typeof p.haptics === "boolean") { state.haptics = p.haptics; changed = true; }
    }
    if ((msg.kind === "a11y.set" || msg.kind === "prefs.set" || msg.kind === undefined) && typeof p.reducedMotion === "boolean") {
      state.reducedMotion = p.reducedMotion; changed = true;
    }
    return changed;
  }

  function canSound() { return state.sound && !state.reducedMotion && ctx !== null; }
  function canHaptics() { return state.haptics && !state.reducedMotion && typeof g.navigator?.vibrate === "function"; }

  function vibrate(pattern) {
    if (!canHaptics()) return false;
    try { return !!g.navigator.vibrate(pattern); } catch { return false; }
  }

  function tone({ type = "sine", f0, f1 = f0, duration, gain, attack = 0.004 }) {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + duration);
    const peak = Math.max(1e-4, gain * state.volume);
    amp.gain.setValueAtTime(1e-4, t);
    amp.gain.exponentialRampToValueAtTime(peak, t + attack);
    amp.gain.exponentialRampToValueAtTime(1e-4, t + duration);
    osc.connect(amp); amp.connect(ctx.destination);
    osc.start(t); osc.stop(t + duration + 0.01);
  }

  function record(kind, played, haptic) {
    log.push({ kind, played, haptic });
    if (log.length > 50) log.shift();
    return { kind, played, haptic };
  }

  /** Low thud; pitch and level scale with impulse (N·s), saturating. */
  function playBumperImpact(impulse = 1e-4) {
    const x = clamp01(Math.abs(Number(impulse) || 0) / 5e-4);
    let played = false;
    if (canSound()) { tone({ type: "sine", f0: 140 - 60 * x, f1: 55, duration: 0.09 + 0.06 * x, gain: 0.3 + 0.7 * x }); played = true; }
    const haptic = vibrate(Math.round(8 + 22 * x));
    return record("bumper", played, haptic);
  }

  /** Descending glide as the helix drops out of synchrony. */
  function playStepOutGlide() {
    let played = false;
    if (canSound()) { tone({ type: "triangle", f0: 660, f1: 220, duration: 0.45, gain: 0.5 }); played = true; }
    const haptic = vibrate([12, 40, 12]);
    return record("step-out", played, haptic);
  }

  /** Two-note chime for an injected or detected fault. */
  function playFaultChime() {
    let played = false;
    if (canSound()) {
      tone({ type: "sine", f0: 880, duration: 0.12, gain: 0.45 });
      tone({ type: "sine", f0: 587, duration: 0.22, gain: 0.4 });
      played = true;
    }
    const haptic = vibrate([20, 60, 20, 60, 20]);
    return record("fault", played, haptic);
  }

  /** Route a bridge cue { kind, intensity }. */
  function handleCue(cue) {
    const kind = typeof cue === "string" ? cue : cue?.kind;
    const intensity = typeof cue === "object" && cue ? cue.intensity : undefined;
    if (kind === "bumper" || kind === "impact") return playBumperImpact(intensity ?? 1e-4);
    if (kind === "step-out" || kind === "stepout") return playStepOutGlide();
    if (kind === "fault") return playFaultChime();
    return record(String(kind), false, false);
  }

  function status() {
    return { ...state, audioAvailable: audioAvailable(), contextCreated: ctx !== null,
      hapticsAvailable: typeof g.navigator?.vibrate === "function" };
  }

  return { enable, mute, applyBridgeMessage, playBumperImpact, playStepOutGlide, playFaultChime, handleCue, status,
    events: () => log.slice() };
}
