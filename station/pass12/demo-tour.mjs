/**
 * demo-tour.mjs — F-key 90-second SCP 8388 guided interview demo mode.
 *
 * Keyboard: F toggles, → / ← step, Esc exits. Pure state machine (no DOM),
 * so it is unit-testable in Node; the workbench binds it to the UI.
 * Suggested timings sum to 90 s. Auto-advance is optional and off by default
 * so the presenter controls the pace on a Teams call.
 */

export const DEMO_TOUR_VERSION = "demo-tour/1.0.0";

export const DEMO_STOPS = Object.freeze([
  Object.freeze({
    id: "bench", n: 1, seconds: 25, tab: "tab-logger",
    title: "Bench Logger → Bench Overlay",
    audience: "measurement chain",
    say: "Log the four signals and mark an event. Send displacement to the overlay. Switch to a Figshare microswimmer trace to test the analysis on measured data from a different system.",
    keys: ["lg-run", "lg-handoff", "fs-source"],
  }),
  Object.freeze({
    id: "pneumatic", n: 2, seconds: 25, tab: "tab-actuator",
    title: "Pneumatic Sequencer",
    audience: "programmable artificial colon",
    say: "Increase the requested peak above the cap. Check the alarm and export the limited schedule. These example limits have no hardware validation.",
    keys: ["ac-peak", "ac-cap", "ac-json"],
  }),
  Object.freeze({
    id: "capsule", n: 3, seconds: 25, tab: "tab-capsule",
    title: "Nonsmooth Capsule & Bifurcation Map",
    audience: "vibro-impact capsule dynamics",
    say: "Look for a change in direction as drive frequency varies. Which operating points would you retest on the bench?",
    keys: ["sweep-status"],
  }),
  Object.freeze({
    id: "rigor", n: 4, seconds: 15, tab: "tab-lab3d", altTab: "tab-confound",
    title: "Live 3D Cutaway + Endoscope Faults / Honest Confounding Sandbox",
    audience: "sim-to-real rigor",
    say: "Freeze the virtual camera, then try glare. Compare a held measurement with a missing marker. Switch to stiffness and test a friction shift.",
    keys: [],
  }),
]);

export const DEMO_TOTAL_SECONDS = DEMO_STOPS.reduce((s, x) => s + x.seconds, 0);

function isEditable(target) {
  if (!target) return false;
  const tag = String(target.tagName || "").toLowerCase();
  return tag === "input" || tag === "textarea" || tag === "select" || target.isContentEditable === true;
}

export function createDemoTour(opts = {}) {
  const stops = opts.stops || DEMO_STOPS;
  const listeners = new Set();
  let active = false, index = 0, alt = false;
  const state = () => ({ active, index, stop: active ? stops[index] : null, count: stops.length, alt,
    tab: active ? (alt && stops[index].altTab ? stops[index].altTab : stops[index].tab) : null,
    elapsedPlanned: stops.slice(0, index).reduce((s, x) => s + x.seconds, 0), totalSeconds: stops.reduce((s, x) => s + x.seconds, 0) });
  const emit = (reason) => { const s = state(); for (const fn of listeners) fn(s, reason); return s; };
  const api = {
    get active() { return active; },
    get index() { return index; },
    state,
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    start(i = 0) { active = true; alt = false; index = Math.min(Math.max(0, i | 0), stops.length - 1); return emit("start"); },
    exit() { if (!active) return state(); active = false; alt = false; return emit("exit"); },
    toggle() { return active ? api.exit() : api.start(0); },
    next() { if (!active) return state(); alt = false; if (index < stops.length - 1) index++; return emit("next"); },
    prev() { if (!active) return state(); alt = false; if (index > 0) index--; return emit("prev"); },
    goTo(i) { if (!active) return state(); alt = false; index = Math.min(Math.max(0, i | 0), stops.length - 1); return emit("goto"); },
    /** On the last stop, flip between the 3D cutaway and the confounding sandbox. */
    toggleAlt() { if (!active || !stops[index].altTab) return state(); alt = !alt; return emit("alt"); },
    /**
     * Handle a KeyboardEvent-like object. Returns true if the tour consumed it.
     * F toggles (ignored while typing in a field, or with Ctrl/⌘/Alt), arrows step, Esc exits.
     */
    handleKey(e) {
      if (!e || e.ctrlKey || e.metaKey || e.altKey) return false;
      const k = e.key;
      if ((k === "f" || k === "F") && !isEditable(e.target)) { api.toggle(); return true; }
      if (!active) return false;
      if (k === "Escape") { api.exit(); return true; }
      if (isEditable(e.target)) return false;
      if (k === "ArrowRight") { api.next(); return true; }
      if (k === "ArrowLeft") { api.prev(); return true; }
      return false;
    },
  };
  return api;
}
