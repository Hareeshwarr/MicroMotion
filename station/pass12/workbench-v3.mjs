/**
 * workbench-v3.mjs — Workbench v3 additions (Pass 12):
 *   - Prototype Runbook tab (runbook.mjs)
 *   - Bench-to-Sim Overlay source selector: synthetic / logger handoff / real Figshare CC0 track
 *   - F-key 90-second guided interview demo tour (demo-tour.mjs)
 * Loads after workbench.mjs and workbench-v2.mjs and only uses their public hooks.
 */
import { createRunbook, FAMILIES } from "./runbook.mjs";
import { ATLAS, getFamily } from "../pass8/atlas-data.mjs";
import { listTracks, trackForOverlay, trackMetrics, FIGSHARE_ATTRIBUTION } from "./figshare-tracks.mjs";
import { createDemoTour, DEMO_STOPS } from "./demo-tour.mjs";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function download(name, text, type) {
  const blob = new Blob([text], { type });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function ready() {
  return new Promise((res) => {
    const tick = () => (window.__workbench && window.__wb2 && document.documentElement.dataset.v2ready === "true") ? res() : setTimeout(tick, 30);
    tick();
  });
}

await ready();
const wb = window.__workbench;
const wb2 = window.__wb2;

/* ------------------------------------------------------------ Runbook */
const runbook = createRunbook();
const restored = runbook.restore();
const rb = { exports: {} };

$("#rb-family").innerHTML = ATLAS.map((f) => '<option value="' + esc(f.id) + '">' + esc(f.name) + "</option>").join("");

function renderRunbook() {
  const s = runbook.snapshot();
  $("#rb-family").value = s.family;
  const p = runbook.progress();
  $("#rb-progress").textContent = p.done + " / " + p.total + " checks done";
  $("#rb-checklist").innerHTML = s.checklist.map((c) =>
    '<li><label class="wb-check"><input type="checkbox" data-check="' + esc(c.id) + '"' + (c.done ? " checked" : "") + "> <span>" + esc(c.text) + '</span> <small class="sub">' + esc(c.phase) + "</small></label></li>").join("");
  $$("#rb-checklist [data-check]").forEach((cb) => cb.addEventListener("change", () => { runbook.toggleCheck(cb.dataset.check, cb.checked); renderRunbook(); }));
  const log = s.calibrationLog;
  $("#rb-cal-table").innerHTML = "<thead><tr><th>#</th><th>Time</th><th>Item</th><th>Value</th><th>Unit</th><th>Note</th><th></th></tr></thead><tbody>" +
    (log.length ? log.map((c, i) => "<tr><td>" + (i + 1) + "</td><td class=\"mono\">" + esc(c.at.slice(11, 19)) + "</td><td>" + esc(c.item) + "</td><td class=\"mono\">" + (c.value === "" ? "" : esc(c.value)) + "</td><td>" + esc(c.unit) + "</td><td>" + esc(c.note) + '</td><td><button type="button" data-del="' + esc(c.id) + '" aria-label="Remove entry ' + (i + 1) + '">✕</button></td></tr>').join("")
      : '<tr><td colspan="7" class="sub">No calibration entries yet.</td></tr>') + "</tbody>";
  $$("#rb-cal-table [data-del]").forEach((b) => b.addEventListener("click", () => { runbook.removeCalibration(b.dataset.del); renderRunbook(); }));
  const rows = runbook.search($("#rb-search").value);
  $("#rb-matrix").innerHTML = "<thead><tr><th>Symptom</th><th>Likely cause</th><th>Diagnostic check</th><th>Fix</th></tr></thead><tbody>" +
    (rows.length ? rows.map((r) => "<tr><td>" + esc(r.symptom) + "</td><td>" + esc(r.cause) + "</td><td>" + esc(r.diagnostic) + "</td><td>" + esc(r.fix) + "</td></tr>").join("")
      : '<tr><td colspan="4" class="sub">No rows match this filter.</td></tr>') + "</tbody>";
  $("#rb-disclaimer").textContent = getFamily(s.family).honestDisclaimer;
}
$("#rb-family").addEventListener("change", (e) => { runbook.setFamily(e.target.value); $("#rb-search").value = ""; renderRunbook(); });
$("#rb-search").addEventListener("input", renderRunbook);
$("#rb-cal-form").addEventListener("submit", (e) => {
  e.preventDefault();
  try {
    const rec = runbook.addCalibration({ item: $("#rb-cal-item").value.trim(), value: $("#rb-cal-value").value.trim(), unit: $("#rb-cal-unit").value.trim(), note: $("#rb-cal-note").value.trim() });
    $("#rb-status").textContent = "Calibration entry “" + rec.item + "” logged.";
    e.target.reset();
  } catch (err) { $("#rb-status").textContent = err.message; }
  renderRunbook();
});
$("#rb-md").addEventListener("click", () => {
  const t = runbook.toMarkdown(); rb.exports.md = t;
  download("micromotion_runbook_" + runbook.family + ".md", t, "text/markdown");
  $("#rb-status").textContent = "Markdown runbook exported (" + t.length + " characters).";
});
$("#rb-json").addEventListener("click", () => {
  const t = runbook.toJSON(); rb.exports.json = t;
  download("micromotion_runbook.json", t, "application/json");
  $("#rb-status").textContent = "JSON runbook exported (" + t.length + " characters).";
});
$("#rb-reset").addEventListener("click", () => { runbook.reset(); $("#rb-status").textContent = "Runbook reset for " + runbook.family + "."; renderRunbook(); });
renderRunbook();
if (restored) $("#rb-status").textContent = "Restored saved runbook state from this browser.";

/* ------------------------------------------------------------ Figshare source in overlay */
const tracks = listTracks();
$("#fs-track").innerHTML = tracks.map((t) => '<option value="' + esc(t.id) + '">' + esc(t.id) + " · " + t.duration.toFixed(2) + " s · " + t.meanSpeedUmS.toFixed(1) + " µm/s</option>").join("");
const fsState = { source: "synthetic", loggerBench: null, figshare: null, last: null };
const NOTE_DEFAULT = $("#ov-note") ? $("#ov-note").textContent : "";

const origSet = wb.setExternalBench.bind(wb);
wb.setExternalBench = (data, label) => {
  // Logger handoff (or any external caller) becomes the "logger" source.
  fsState.loggerBench = data ? { data, label: label || "bench (logger handoff)" } : null;
  fsState.source = data ? "logger" : "synthetic";
  syncRadios();
  const r = origSet(data, label);
  fsState.last = r;
  return r;
};

function syncRadios() { $$('input[name="ov-source"]').forEach((r) => { r.checked = r.value === fsState.source; }); }

function applySource(src) {
  const tag = $("#view-overlay .tag");
  if (src === "figshare") {
    const id = $("#fs-track").value || tracks[0].id;
    const axis = $("#fs-axis").value || "x";
    const f = trackForOverlay(id, { axis });
    fsState.source = "figshare";
    fsState.figshare = { id, axis, label: f.label };
    origSet(f.data, f.label);
    const m = trackMetrics(id);
    $("#fs-info").textContent = FIGSHARE_ATTRIBUTION.citation + " Track " + id + ": " + m.samples + " samples, " + m.duration.toFixed(2) +
      " s, path " + m.pathLengthUm.toFixed(1) + " µm, mean speed " + m.meanSpeedUmS.toFixed(2) + " µm/s, straightness " + m.straightness.toFixed(3) +
      (f.meta.flipped ? ", X sign flipped so progression is positive" : "") + ". " + FIGSHARE_ATTRIBUTION.scopeNote +
      " The capsule simulation is a different robot at a different scale, so the residual is a pipeline demonstration, not a validation.";
    if (tag) { tag.textContent = "real published track · CC0"; tag.className = "tag info"; }
    if ($("#ov-note")) $("#ov-note").textContent = "The bench trace is a real published experimental trajectory (Smita Sontakke, Figshare, CC0), converted from pixels at 0.2802 µm/px and zeroed at its first sample. It is an artificial microswimmer track, not a capsule test, so the residual against the capsule simulation demonstrates the analysis pipeline and is not a validation.";
  } else if (src === "logger") {
    if (!fsState.loggerBench) {
      $("#fs-info").textContent = "No Bench Logger handoff yet. Open Bench Logger, record or upload a log, then press “Send to Bench Overlay”.";
      syncRadios();
      return;
    }
    fsState.source = "logger";
    origSet(fsState.loggerBench.data, fsState.loggerBench.label);
    if (tag) { tag.textContent = "bench logger handoff"; tag.className = "tag warn"; }
    if ($("#ov-note")) $("#ov-note").textContent = "The bench trace is the displacement channel handed off from the Bench Logger (simulated stream, uploaded CSV or Web Serial), compared with the capsule simulation.";
  } else {
    fsState.source = "synthetic";
    origSet(null);
    $("#fs-info").textContent = FIGSHARE_ATTRIBUTION.citation + " 8 published tracks bundled offline.";
    if (tag) { tag.textContent = "synthetic bench stand-in"; tag.className = "tag warn"; }
    if ($("#ov-note")) $("#ov-note").textContent = NOTE_DEFAULT;
  }
  syncRadios();
  fsState.last = wb.overlay;
}
$$('input[name="ov-source"]').forEach((r) => r.addEventListener("change", () => { if (r.checked) applySource(r.value); }));
$("#fs-track").addEventListener("change", () => { if (fsState.source === "figshare") applySource("figshare"); });
$("#fs-axis").addEventListener("change", () => { if (fsState.source === "figshare") applySource("figshare"); });

/* ------------------------------------------------------------ Demo tour */
const tour = createDemoTour();
function setPressed(on) { $("#demo-toggle").setAttribute("aria-pressed", String(on)); }

function renderTour(s) {
  const bar = $("#demo-bar");
  bar.hidden = !s.active;
  document.body.classList.toggle("v3-demo-on", s.active);
  setPressed(s.active);
  if (!s.active) return;
  const st = s.stop;
  $("#demo-step").textContent = "Stop " + st.n + " / " + s.count;
  $("#demo-title").textContent = st.title;
  $("#demo-audience").textContent = st.audience;
  $("#demo-time").textContent = "~" + st.seconds + " s · planned " + s.elapsedPlanned + "–" + (s.elapsedPlanned + st.seconds) + " s of " + s.totalSeconds + " s";
  $("#demo-say").textContent = st.say;
  $("#demo-prev").disabled = s.index === 0;
  $("#demo-next").disabled = s.index === s.count - 1;
  $("#demo-alt").hidden = !st.altTab;
  $("#demo-dots").innerHTML = DEMO_STOPS.map((d, i) => '<span class="v3-dot' + (i === s.index ? " on" : "") + '"></span>').join("");
  wb.selectTab(s.tab);
  if (st.id === "bench") {
    const run = $("#lg-run");
    if (run && run.getAttribute("aria-pressed") !== "true") run.click();
  }
  if (st.id === "pneumatic") {
    const peak = $("#ac-peak"), cap = $("#ac-cap");
    if (peak && cap && Number(peak.value) > Number(cap.value)) { /* leave as is; alarm is part of the story */ }
  }
  const target = document.getElementById(s.tab);
  if (target) target.scrollIntoView({ block: "nearest", behavior: "auto" });
}
tour.onChange(renderTour);
$("#demo-toggle").addEventListener("click", () => tour.toggle());
$("#demo-prev").addEventListener("click", () => tour.prev());
$("#demo-next").addEventListener("click", () => tour.next());
$("#demo-exit").addEventListener("click", () => tour.exit());
$("#demo-alt").addEventListener("click", () => tour.toggleAlt());
document.addEventListener("keydown", (e) => {
  if (!e.repeat && tour.handleKey(e)) { e.preventDefault(); e.stopPropagation(); }
}, true);

window.__wb3 = {
  runbook, tour, fsState, tracks, renderRunbook,
  get overlaySource() { return fsState.source; },
  applySource,
  selectFigshare(id, axis) { if (id) $("#fs-track").value = id; if (axis) $("#fs-axis").value = axis; applySource("figshare"); return wb.overlay; },
};
document.documentElement.dataset.v3ready = "true";
