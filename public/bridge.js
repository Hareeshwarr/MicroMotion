/*!
 * MicroMotion bridge.js — Protocol v2 (Pass 5, 26 December 2026)
 *
 * Drop-in replacement for /bridge.js. The shell injects this file into every tool's
 * srcdoc before the tool's first <script> (see app.js), inside a sandbox without
 * allow-same-origin, so the tool has an opaque origin and cannot use storage.
 *
 * Backwards compatible with protocol 1:
 *   shell -> tool : { studio: 1, action: "active" | "read" | "restore", value }
 *   tool -> shell : { kind: "record", value }
 *   and the requestAnimationFrame pause-when-hidden behaviour of the live bridge.
 *
 * Protocol 2 envelope (both directions):
 *   { studio: 2, id: string, kind: string, payload: object, ts: number, replyTo?: string }
 *   Pass 2/3 alias accepted on input: { mm: 2, id, type, payload } (normalised to studio: 2 / kind).
 *
 * Kinds, shell -> tool:
 *   snapshot.read {}                          -> snapshot.data { module, fidelity, stateVersion, config?, state, legacy?, capturedAt }
 *   snapshot.restore { bundle | state }       -> snapshot.restored { ok, fidelity, method, reason? }
 *   theme.set { theme: "dark"|"light" }       (also sent as legacy { studio:1, action:"theme", value })
 *   units.set { unitSystem: "lab"|"si"|"clinical", locale? }
 *   a11y.set { reducedMotion, contrast: "normal"|"more", forcedColors, announce: "polite"|"off" }
 *   sensory.set { sound, haptics }
 *   prefs.set { locale, unitSystem, sound, haptics }          (Pass 4)
 *   active { value } | ping {}
 * Kinds, tool -> shell:
 *   tool.ready { module, bridge: 2, protocol1: true, adapters: { snapshot, restore }, legacyScrape }
 *   snapshot.data, snapshot.restored
 *   a11y.summary { kind, text, priority: "polite" }
 *   a11y.table { caption, columns: [{ name, unit }], rows, truncated }
 *   cue { kind, intensity?, simTime_s? }                         (Pass 4)
 *   bridge.error { code, message, replyTo? }
 *   plus legacy pass-through kinds the live shell already routes: record, paper, tracks, replay, openTracker
 *
 * Security: messages are accepted only when e.source === parent (tool side). Payloads must be
 * plain structured-cloneable data without __proto__/constructor/prototype keys (depth <= 12).
 * Legacy tool -> shell messages are relayed only for allowlisted kinds, and paper URLs are
 * forced through the https-only sanitizer.
 */
(function bridgeV2(root) {
  "use strict";

  var PROTOCOL = 2;
  var MAX_ID = 64;
  var MAX_SUMMARY = 300;
  var MAX_TABLE_ROWS = 200;
  var MAX_TABLE_COLS = 24;
  var MAX_CELL = 200;
  var DANGEROUS = { "__proto__": true, "constructor": true, "prototype": true };

  var MODULES = ["Live", "Capsule", "Swarm", "Nano", "Tracker", "Bench", "Design", "Jig", "Challenge",
    "Study", "Data", "Feed", "Research", "Archive", "Logger", "Actuator", "Stiffness", "Runbook", "Atlas", "Lab3D", "Workbench"];

  var KINDS_IN = ["snapshot.read", "snapshot.restore", "theme.set", "units.set", "a11y.set", "sensory.set",
    "prefs.set", "demo.set", "review.set", "tour.step", "active", "ping", "vault.restore"];
  var LEGACY_OUT = ["record", "paper", "tracks", "replay", "openTracker"];
  var PAPER_HOSTS = ["europepmc.org", "www.ebi.ac.uk", "doi.org", "dx.doi.org"];

  /* ---------------------------------------------------------------- validation */

  function isPlainObject(o) {
    if (o === null || typeof o !== "object" || Array.isArray(o)) return false;
    var p = Object.getPrototypeOf(o);
    return p === Object.prototype || p === null;
  }

  function hasDangerousKey(o, depth, seen) {
    if (o === null || typeof o !== "object") return false;
    if (depth > 12) return true;
    seen = seen || [];
    if (seen.indexOf(o) !== -1) return false;
    seen.push(o);
    var keys = Object.keys(o);
    for (var i = 0; i < keys.length; i++) {
      if (DANGEROUS[keys[i]] === true && Object.prototype.hasOwnProperty.call(DANGEROUS, keys[i])) return true;
      if (hasDangerousKey(o[keys[i]], depth + 1, seen)) return true;
    }
    // JSON.parse can create an own "__proto__" key that Object.keys reports; check explicitly too
    if (Object.prototype.hasOwnProperty.call(o, "__proto__")) return true;
    return false;
  }

  function validId(id) {
    return typeof id === "string" && id.length > 0 && id.length <= MAX_ID && /^[A-Za-z0-9._:-]+$/.test(id);
  }

  /** Normalise protocol 2 envelopes. Returns null if not a v2 envelope, or { error } if malformed. */
  function normalizeEnvelope(d) {
    if (!isPlainObject(d)) return null;
    var isV2 = d.studio === 2 || d.mm === 2;
    if (!isV2) return null;
    if (hasDangerousKey(d, 0)) return { error: "dangerous-key" };
    var kind = typeof d.kind === "string" ? d.kind : (typeof d.type === "string" ? d.type : null);
    if (!kind || kind.length > 40 || !/^[a-z][a-z0-9]*(\.[a-z][a-zA-Z0-9]*)*$/.test(kind)) return { error: "bad-kind" };
    if (d.id !== undefined && !validId(d.id)) return { error: "bad-id" };
    if (d.replyTo !== undefined && !validId(d.replyTo)) return { error: "bad-replyTo" };
    var payload = d.payload === undefined ? {} : d.payload;
    if (!isPlainObject(payload)) return { error: "bad-payload" };
    if (d.ts !== undefined && (typeof d.ts !== "number" || !isFinite(d.ts))) return { error: "bad-ts" };
    return { studio: 2, id: d.id, kind: kind, payload: payload, ts: d.ts, replyTo: d.replyTo };
  }

  function validateEnvelope(d) {
    var n = normalizeEnvelope(d);
    return !!n && !n.error;
  }

  /* ---------------------------------------------------------------- sanitisers */

  /**
   * Strict https URL sanitizer. Returns the normalised href or null.
   * Blocks javascript:, data:, blob:, http:, file:, vbscript:, protocol-relative tricks and credentials.
   * options.hosts: optional allowlist of hostnames (paper links use PAPER_HOSTS).
   */
  function sanitizeHttpsUrl(raw, options) {
    if (typeof raw !== "string" || raw.length === 0 || raw.length > 2048) return null;
    var s = raw.trim();
    // Strip ASCII control chars and whitespace that browsers ignore inside schemes ("java\nscript:")
    var probe = s.replace(/[\u0000-\u0020\u007f-\u009f]/g, "").toLowerCase();
    if (probe.indexOf("https://") !== 0) return null;
    var u;
    try { u = new URL(s); } catch (e) { return null; }
    if (u.protocol !== "https:") return null;
    if (u.username || u.password) return null;
    if (!u.hostname) return null;
    if (options && options.hosts && options.hosts.indexOf(u.hostname.toLowerCase()) === -1) return null;
    return u.href;
  }

  function safePaperUrl(raw) {
    return sanitizeHttpsUrl(raw, { hosts: PAPER_HOSTS });
  }

  /** Alphanumeric CSV/record ID sanitizer: keeps [A-Za-z0-9._-], 1..64 chars, else null. */
  function sanitizeCsvId(raw) {
    if (typeof raw !== "string" && typeof raw !== "number") return null;
    var s = String(raw).trim();
    if (!/^[A-Za-z0-9._-]{1,64}$/.test(s)) return null;
    if (s === "." || s === "..") return null;
    return s;
  }

  /** Europe PMC source codes are exactly three uppercase letters. */
  function sanitizeSourceCode(raw) {
    return typeof raw === "string" && /^[A-Z]{3}$/.test(raw) ? raw : null;
  }

  function stripMarkup(text, max) {
    var s = String(text == null ? "" : text).replace(/<[^>]*>/g, " ").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/\s+/g, " ").trim();
    return s.length > max ? s.slice(0, max - 1) + "\u2026" : s;
  }

  function sanitizeTable(t) {
    if (!isPlainObject(t)) return null;
    var cols = Array.isArray(t.columns) ? t.columns.slice(0, MAX_TABLE_COLS) : [];
    var columns = cols.map(function (c) {
      if (isPlainObject(c)) return { name: stripMarkup(c.name, 60), unit: stripMarkup(c.unit || "", 20) };
      return { name: stripMarkup(c, 60), unit: "" };
    });
    var rowsIn = Array.isArray(t.rows) ? t.rows : [];
    var truncated = !!t.truncated || rowsIn.length > MAX_TABLE_ROWS;
    var rows = rowsIn.slice(0, MAX_TABLE_ROWS).map(function (r) {
      var arr = Array.isArray(r) ? r : [r];
      return arr.slice(0, MAX_TABLE_COLS).map(function (v) {
        if (typeof v === "number") return isFinite(v) ? v : null;
        if (v === null || v === undefined) return null;
        if (typeof v === "boolean") return v;
        return stripMarkup(v, MAX_CELL);
      });
    });
    return { caption: stripMarkup(t.caption || "", 160), columns: columns, rows: rows, truncated: truncated };
  }

  /* ---------------------------------------------------------------- envelope helpers */

  var counter = 0;
  function newId() {
    counter = (counter + 1) % 1e9;
    return "b" + Date.now().toString(36) + "-" + counter.toString(36);
  }

  function makeEnvelope(kind, payload, extra) {
    var env = { studio: PROTOCOL, id: newId(), kind: kind, payload: payload || {}, ts: Date.now() };
    if (extra && extra.replyTo) env.replyTo = extra.replyTo;
    if (extra && extra.id) env.id = extra.id;
    return env;
  }

  /* ---------------------------------------------------------------- tool-side runtime */

  function detectModule(win) {
    try {
      var m = win.__MM_MODULE__;
      if (typeof m === "string" && MODULES.indexOf(m) !== -1) return m;
      var t = (win.document && win.document.title) || "";
      for (var i = 0; i < MODULES.length; i++) if (t.indexOf(MODULES[i]) !== -1) return MODULES[i];
    } catch (e) { /* ignore */ }
    return null;
  }

  function cloneSafe(v) {
    try { return JSON.parse(JSON.stringify(v === undefined ? null : v)); } catch (e) { return null; }
  }

  function installTool(win) {
    var doc = win.document;
    var parentWin = win.parent;

    /* Protocol 1 behaviour: pause animation frames while the tool is hidden. */
    var raf = win.requestAnimationFrame.bind(win), cancel = win.cancelAnimationFrame.bind(win);
    var queue = new Map(), awake = true, serial = 0;
    function schedule(i, r) { r.handle = raf(function (t) { if (!awake) { r.handle = null; return; } queue.delete(i); r.f(t); }); }
    win.requestAnimationFrame = function (f) { var i = ++serial, r = { f: f }; queue.set(i, r); if (awake) schedule(i, r); return i; };
    win.cancelAnimationFrame = function (i) { var r = queue.get(i); if (r) { if (r.handle) cancel(r.handle); queue.delete(i); } };
    function setAwake(v) { awake = !!v; if (awake) queue.forEach(function (r, i) { if (!r.handle) schedule(i, r); }); }

    /* Protocol 1 DOM scraper, kept verbatim in behaviour as the legacy fallback. */
    function visible(el) { return !!el.getClientRects().length; }
    function collect() {
      var settings = {};
      var fields = doc.querySelectorAll("input,select,textarea");
      for (var i = 0; i < fields.length; i++) {
        var e = fields[i];
        if (visible(e) && e.type !== "file" && e.type !== "password") {
          var key = e.id || e.name || e.getAttribute("aria-label");
          if (key) settings[key] = e.type === "checkbox" ? e.checked : String(e.value).slice(0, 250);
        }
      }
      var btns = doc.querySelectorAll('button.active,button.on,button[aria-pressed="true"]');
      for (var j = 0; j < btns.length; j++) if (visible(btns[j])) settings[btns[j].innerText.slice(0, 65)] = true;
      var sel = "#source,#stats,#summary,#notice,#note,#table,#totals,#mapStats,#inspect,#ratio,#result,#scoreboard,#readings,#aCount,#bCount,#conclusion,#sample,#count,#scope,.stats,.kpis,.metrics,.notice,output";
      var results = Array.prototype.filter.call(doc.querySelectorAll(sel), visible).map(function (x) { return x.innerText.trim(); }).filter(Boolean);
      var src = doc.getElementById("source");
      return { settings: settings, results: results.length ? Array.from(new Set(results)).join("\n").slice(0, 4000) : doc.body.innerText.slice(0, 2400), source: src && src.innerText ? src.innerText.slice(0, 140) : undefined };
    }

    /* Legacy restore fallback: write scraped settings back into matching form fields. */
    function applyLegacySettings(settings) {
      if (!isPlainObject(settings)) return 0;
      var applied = 0;
      Object.keys(settings).forEach(function (key) {
        var val = settings[key];
        var el = null;
        try { el = doc.getElementById(key) || doc.querySelector('[name="' + cssEscape(key) + '"]') || doc.querySelector('[aria-label="' + cssEscape(key) + '"]'); } catch (e) { el = null; }
        if (el && /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) {
          if (el.type === "checkbox") el.checked = !!val; else el.value = String(val);
          el.dispatchEvent(new win.Event("input", { bubbles: true }));
          el.dispatchEvent(new win.Event("change", { bubbles: true }));
          applied++;
          return;
        }
        if (val === true) {
          var bs = doc.querySelectorAll("button");
          for (var k = 0; k < bs.length; k++) {
            if (bs[k].innerText.slice(0, 65) === key) {
              var pressed = bs[k].classList.contains("active") || bs[k].classList.contains("on") || bs[k].getAttribute("aria-pressed") === "true";
              if (!pressed) bs[k].click();
              applied++;
              break;
            }
          }
        }
      });
      return applied;
    }
    function cssEscape(s) { return String(s).replace(/["\\\]\[]/g, "\\$&"); }

    var adapter = null;
    var state = { theme: null, unitSystem: "lab", locale: null, a11y: null, sensory: null };
    var stats = { dropped: 0, received: 0 };

    function post(msg) {
      try { parentWin.postMessage(msg, "*"); } catch (e) { /* opaque origin still allows postMessage */ }
    }
    function send(kind, payload, replyTo) { post(makeEnvelope(kind, payload, replyTo ? { replyTo: replyTo } : null)); }

    function adapters() {
      return {
        snapshot: !!(adapter && adapter.capture) || typeof win.snapshot === "function",
        restore: !!(adapter && adapter.restore) || typeof win.restore === "function"
      };
    }

    function moduleName() { return (adapter && adapter.module) || detectModule(win); }

    async function captureSnapshot() {
      var mod = moduleName();
      if (adapter && typeof adapter.capture === "function") {
        var c = await adapter.capture();
        return { module: mod, fidelity: c.fidelity || "full", stateVersion: adapter.stateVersion || 1, config: cloneSafe(c.config), state: cloneSafe(c.state), channels: c.channels ? cloneSafe(c.channels) : undefined, capturedAt: new Date().toISOString() };
      }
      if (typeof win.snapshot === "function") {
        var s;
        try { s = win.snapshot(); } catch (e) { s = collect(); }
        s = cloneSafe(s);
        return { module: mod, fidelity: typeof win.restore === "function" ? "full" : "parameters-only", stateVersion: 1, state: s, legacy: s, capturedAt: new Date().toISOString() };
      }
      var scraped = cloneSafe(collect());
      return { module: mod, fidelity: "legacy-scraped", stateVersion: 0, state: scraped, legacy: scraped, capturedAt: new Date().toISOString() };
    }

    async function restoreSnapshot(payload) {
      var bundle = isPlainObject(payload.bundle) ? payload.bundle : payload;
      var st = bundle.state !== undefined ? bundle.state : bundle;
      var legacy = bundle.legacy !== undefined ? bundle.legacy : (isPlainObject(st) && st.settings ? st : null);
      if (adapter && typeof adapter.restore === "function") {
        var s = st;
        if (adapter.migrate && bundle.stateVersion && bundle.stateVersion !== adapter.stateVersion) s = adapter.migrate(bundle.stateVersion, st);
        await adapter.restore({ config: bundle.config, state: s, channels: bundle.channels });
        return { ok: true, fidelity: "full", method: "adapter" };
      }
      if (typeof win.restore === "function") {
        var arg = legacy || st;
        await win.restore(arg);
        return { ok: true, fidelity: "full", method: "window.restore" };
      }
      if (legacy && isPlainObject(legacy.settings)) {
        var n = applyLegacySettings(legacy.settings);
        return { ok: n > 0, fidelity: "legacy-scraped", method: "form-fields", applied: n, reason: n > 0 ? undefined : "no matching fields" };
      }
      return { ok: false, fidelity: "none", method: "unsupported", reason: "tool has no restore and snapshot has no scraped settings" };
    }

    function setData(name, value) { doc.documentElement.dataset[name] = String(value); }

    function applyTheme(theme) {
      if (theme !== "dark" && theme !== "light") return false;
      state.theme = theme;
      setData("theme", theme);
      doc.documentElement.style.colorScheme = theme;
      emit("theme", theme);
      return true;
    }

    var listeners = {};
    function on(evt, fn) { (listeners[evt] = listeners[evt] || []).push(fn); return function () { listeners[evt] = listeners[evt].filter(function (f) { return f !== fn; }); }; }
    function emit(evt, value) { (listeners[evt] || []).forEach(function (f) { try { f(value); } catch (e) { /* listener error */ } }); }

    async function handleV2(env) {
      var p = env.payload;
      switch (env.kind) {
        case "snapshot.read": {
          try { send("snapshot.data", await captureSnapshot(), env.id); }
          catch (e) { send("bridge.error", { code: "capture-failed", message: String(e && e.message || e) }, env.id); }
          return;
        }
        case "snapshot.restore":
        case "vault.restore": {
          try { send("snapshot.restored", await restoreSnapshot(p), env.id); }
          catch (e) { send("snapshot.restored", { ok: false, fidelity: "none", method: "error", reason: String(e && e.message || e) }, env.id); }
          return;
        }
        case "theme.set": {
          var ok = applyTheme(p.theme);
          if (typeof p.embedded === "boolean") setData("embedded", p.embedded);
          if (typeof p.reducedMotion === "boolean") { setData("reducedMotion", p.reducedMotion); }
          if (p.contrast === "more" || p.contrast === "normal") setData("contrast", p.contrast);
          if (!ok) send("bridge.error", { code: "bad-theme", message: "theme must be dark or light" }, env.id);
          return;
        }
        case "units.set": {
          if (["lab", "si", "clinical"].indexOf(p.unitSystem) === -1) { send("bridge.error", { code: "bad-units", message: "unitSystem must be lab, si or clinical" }, env.id); return; }
          state.unitSystem = p.unitSystem;
          setData("units", p.unitSystem);
          if (typeof p.locale === "string" && /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(p.locale)) { state.locale = p.locale; setData("locale", p.locale); }
          emit("units", { unitSystem: state.unitSystem, locale: state.locale });
          return;
        }
        case "a11y.set": {
          var a = {
            reducedMotion: !!p.reducedMotion,
            contrast: p.contrast === "more" ? "more" : "normal",
            forcedColors: !!p.forcedColors,
            announce: p.announce === "off" ? "off" : "polite"
          };
          state.a11y = a;
          setData("reducedMotion", a.reducedMotion);
          setData("motion", a.reducedMotion ? "reduce" : "full");
          setData("contrast", a.contrast);
          setData("forcedColors", a.forcedColors);
          emit("a11y", a);
          return;
        }
        case "sensory.set": {
          state.sensory = { sound: !!p.sound, haptics: !!p.haptics };
          setData("sound", state.sensory.sound);
          setData("haptics", state.sensory.haptics);
          emit("sensory", state.sensory);
          return;
        }
        case "prefs.set": {
          if (p.unitSystem !== undefined) await handleV2({ kind: "units.set", payload: { unitSystem: p.unitSystem, locale: p.locale }, id: env.id });
          if (p.sound !== undefined || p.haptics !== undefined) await handleV2({ kind: "sensory.set", payload: { sound: p.sound, haptics: p.haptics }, id: env.id });
          return;
        }
        case "demo.set": { if (typeof p.enabled === "boolean") { setData("demo", p.enabled); emit("demo", p.enabled); } return; }
        case "review.set": { setData("review", p.readOnly ? "true" : "false"); emit("review", p); return; }
        case "tour.step": { emit("tour", p); return; }
        case "active": { setAwake(p.value !== undefined ? p.value : p.active); return; }
        case "ping": { send("tool.ready", readyPayload(), env.id); return; }
        default: return;
      }
    }

    function readyPayload() {
      return { module: moduleName(), bridge: 2, protocol1: true, adapters: adapters(), legacyScrape: !(adapter && adapter.capture) && typeof win.snapshot !== "function" };
    }

    win.addEventListener("message", function (e) {
      if (e.source !== parentWin || parentWin === win) return;
      var d = e.data;
      if (!d || typeof d !== "object") return;
      stats.received++;
      if (d.studio === 2 || d.mm === 2) {
        var env = normalizeEnvelope(d);
        if (!env || env.error || KINDS_IN.indexOf(env.kind) === -1) { stats.dropped++; return; }
        handleV2(env);
        return;
      }
      if (d.studio !== 1 || hasDangerousKey(d, 0)) return;
      /* Protocol 1 */
      if (d.action === "active") { setAwake(d.value); return; }
      if (d.action === "theme") { applyTheme(d.value); return; }
      if (d.action === "read") {
        var s;
        try { s = typeof win.snapshot === "function" ? win.snapshot() : collect(); s = cloneSafe(s); }
        catch (err) { s = collect(); }
        post({ kind: "record", value: s });
        return;
      }
      if (d.action === "restore") {
        if (typeof win.restore === "function") { try { win.restore(d.value); } catch (err) { /* tool rejected */ } }
        else if (adapter && adapter.restore) { Promise.resolve(adapter.restore({ state: d.value })).catch(function () {}); }
        else if (isPlainObject(d.value) && isPlainObject(d.value.settings)) { applyLegacySettings(d.value.settings); }
        else if (isPlainObject(d.value) && isPlainObject(d.value.state) && isPlainObject(d.value.state.settings)) { applyLegacySettings(d.value.state.settings); }
      }
    });

    var api = {
      protocol: PROTOCOL,
      /** Register a ToolStateAdapter (Pass 2 §1.3): { module, stateVersion, capture(), restore(bundle), migrate? } */
      register: function (a) {
        if (!isPlainObject(a) || typeof a.capture !== "function" || typeof a.restore !== "function") throw new TypeError("adapter needs capture() and restore()");
        adapter = a;
        send("tool.ready", readyPayload());
        return api;
      },
      capture: captureSnapshot,
      restore: restoreSnapshot,
      /** Polite status text for the shell live region (<= 300 chars, markup stripped). */
      announce: function (text, kind) {
        if (state.a11y && state.a11y.announce === "off") return;
        send("a11y.summary", { kind: ["physics", "anomaly", "state"].indexOf(kind) !== -1 ? kind : "state", text: stripMarkup(text, MAX_SUMMARY), priority: "polite" });
      },
      /** Accessible table behind a canvas/3D view (<= 200 rows, <= 24 columns). */
      publishTable: function (table) {
        var t = sanitizeTable(table);
        if (t) send("a11y.table", t);
      },
      /** Report a sensory event; only the shell decides whether to play sound or vibrate. */
      cue: function (kind, intensity, simTime) {
        var kinds = ["impact", "stepout", "anomaly", "fault", "complete", "detent", "saved", "error"];
        if (kinds.indexOf(kind) === -1) return;
        var p = { kind: kind };
        if (typeof intensity === "number" && isFinite(intensity)) p.intensity = Math.max(0, Math.min(1, intensity));
        if (typeof simTime === "number" && isFinite(simTime)) p.simTime_s = simTime;
        send("cue", p);
      },
      /** Legacy tool -> shell messages (paper, tracks, replay, openTracker), sanitised. */
      sendLegacy: function (msg) {
        if (!isPlainObject(msg) || LEGACY_OUT.indexOf(msg.kind) === -1) return false;
        var clean = cloneSafe(msg);
        if (!clean) return false;
        if (clean.kind === "paper") {
          var safe = safePaperUrl(clean.url);
          if (!safe && sanitizeSourceCode(clean.source) && sanitizeCsvId(clean.id)) safe = "https://europepmc.org/article/" + clean.source + "/" + sanitizeCsvId(clean.id);
          if (safe) clean.url = safe; else delete clean.url;
          if (clean.id !== undefined) { var cid = sanitizeCsvId(clean.id); if (cid) clean.id = cid; else delete clean.id; }
        }
        post(clean);
        return true;
      },
      on: on,
      getState: function () { return JSON.parse(JSON.stringify(state)); },
      getStats: function () { return { dropped: stats.dropped, received: stats.received }; },
      sanitizeHttpsUrl: sanitizeHttpsUrl,
      safePaperUrl: safePaperUrl,
      sanitizeCsvId: sanitizeCsvId
    };

    root.MicroMotionBridge = api;

    function announceReady() {
      setData("embedded", true);
      send("tool.ready", readyPayload());
    }
    if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", announceReady);
    else announceReady();
    return api;
  }

  /* ---------------------------------------------------------------- shell-side helper */

  /**
   * createShellBridge({ getFrames: () => Map(module -> iframe), onEvent(module, kind, payload, env), timeoutMs })
   * Identifies senders by e.source against ALL cached tool frames (not only the open one).
   */
  function createShellBridge(opts) {
    var getFrames = opts.getFrames;
    var timeoutMs = opts.timeoutMs || 3000;
    var pending = new Map();
    var dropped = 0;
    var rate = new Map();

    function framesBySource() {
      var m = new Map();
      var frames = getFrames();
      frames.forEach(function (frame, name) { if (frame && frame.contentWindow) m.set(frame.contentWindow, name); });
      return m;
    }

    function allowed(module) {
      var now = Date.now();
      var r = rate.get(module) || { t: now, n: 0 };
      if (now - r.t > 1000) { r.t = now; r.n = 0; }
      r.n++;
      rate.set(module, r);
      return r.n <= 240;
    }

    function postTo(module, msg) {
      var frame = getFrames().get(module);
      if (!frame || !frame.contentWindow) return false;
      frame.contentWindow.postMessage(msg, "*");
      return true;
    }

    function request(module, kind, payload, waitFor) {
      var env = makeEnvelope(kind, payload);
      return new Promise(function (resolve) {
        if (waitFor) {
          var timer = setTimeout(function () { pending.delete(env.id); resolve({ ok: false, timeout: true }); }, timeoutMs);
          pending.set(env.id, { resolve: resolve, timer: timer, waitFor: waitFor, module: module });
        }
        if (!postTo(module, env) && waitFor) { var p = pending.get(env.id); clearTimeout(p.timer); pending.delete(env.id); resolve({ ok: false, error: "no-frame" }); }
        if (!waitFor) resolve({ ok: true, id: env.id });
      });
    }

    function settle(env, module) {
      if (!env.replyTo) return false;
      var p = pending.get(env.replyTo);
      if (!p || p.module !== module || p.waitFor.indexOf(env.kind) === -1) return false;
      clearTimeout(p.timer);
      pending.delete(env.replyTo);
      p.resolve(Object.assign({ ok: true }, env.payload));
      return true;
    }

    function onMessage(e) {
      var module = framesBySource().get(e.source);
      if (!module) return;
      var d = e.data;
      if (!d || typeof d !== "object" || Array.isArray(d)) { dropped++; return; }
      if (!allowed(module)) { dropped++; return; }
      if (d.studio === 2 || d.mm === 2) {
        var env = normalizeEnvelope(d);
        if (!env || env.error) { dropped++; return; }
        if (settle(env, module)) return;
        var p = env.payload;
        if (env.kind === "a11y.summary") p = { kind: p.kind, text: stripMarkup(p.text, MAX_SUMMARY), priority: "polite" };
        if (env.kind === "a11y.table") { p = sanitizeTable(p); if (!p) { dropped++; return; } }
        if (opts.onEvent) opts.onEvent(module, env.kind, p, env);
        return;
      }
      if (typeof d.kind === "string" && LEGACY_OUT.indexOf(d.kind) !== -1) {
        if (hasDangerousKey(d, 0)) { dropped++; return; }
        if (d.kind === "paper") {
          if (module !== "Feed") { dropped++; return; }
          var safe = safePaperUrl(d.url);
          if (!safe && sanitizeSourceCode(d.source) && sanitizeCsvId(d.id)) safe = "https://europepmc.org/article/" + d.source + "/" + sanitizeCsvId(d.id);
          d = Object.assign({}, d, { url: safe || undefined });
        }
        if (d.kind === "replay" && module !== "Tracker") { dropped++; return; }
        if (d.kind === "tracks" && module !== "Tracker" && module !== "Data") { dropped++; return; }
        if (d.kind === "openTracker" && module !== "Challenge") { dropped++; return; }
        if (opts.onLegacy) opts.onLegacy(module, d);
        return;
      }
      dropped++;
    }

    root.addEventListener("message", onMessage);

    function broadcast(kind, payload) {
      getFrames().forEach(function (frame, name) { postTo(name, makeEnvelope(kind, payload)); });
    }

    return {
      protocol: PROTOCOL,
      requestSnapshot: function (module) { return request(module, "snapshot.read", {}, ["snapshot.data", "bridge.error"]); },
      restoreSnapshot: function (module, bundle) { return request(module, "snapshot.restore", { bundle: bundle }, ["snapshot.restored", "bridge.error"]); },
      /** Legacy protocol 1 read, for shells not yet migrated. */
      readLegacy: function (module) { return postTo(module, { studio: 1, action: "read" }); },
      setTheme: function (theme, extra) {
        getFrames().forEach(function (frame, name) {
          postTo(name, { studio: 1, action: "theme", value: theme });
          postTo(name, makeEnvelope("theme.set", Object.assign({ theme: theme, embedded: true }, extra || {})));
        });
      },
      setUnits: function (unitSystem, locale) { broadcast("units.set", { unitSystem: unitSystem, locale: locale }); },
      setA11y: function (a) { broadcast("a11y.set", a); },
      setSensory: function (s) { broadcast("sensory.set", s); },
      broadcast: broadcast,
      detach: function () { root.removeEventListener("message", onMessage); },
      droppedCount: function () { return dropped; }
    };
  }

  var exported = {
    PROTOCOL: PROTOCOL,
    MODULES: MODULES,
    KINDS_IN: KINDS_IN,
    makeEnvelope: makeEnvelope,
    normalizeEnvelope: normalizeEnvelope,
    validateEnvelope: validateEnvelope,
    hasDangerousKey: hasDangerousKey,
    sanitizeHttpsUrl: sanitizeHttpsUrl,
    safePaperUrl: safePaperUrl,
    sanitizeCsvId: sanitizeCsvId,
    sanitizeSourceCode: sanitizeSourceCode,
    sanitizeTable: sanitizeTable,
    stripMarkup: stripMarkup,
    createShellBridge: createShellBridge
  };
  root.MicroMotionBridgeCore = exported;

  var isToolFrame = false;
  try { isToolFrame = typeof root.parent !== "undefined" && root.parent !== root && !!root.document; } catch (e) { isToolFrame = false; }
  if (isToolFrame) installTool(root);
})(typeof window !== "undefined" ? window : globalThis);

if(window!==window.parent&&document.head)(()=>{
 const standalone=parent===window
 const style=document.createElement('style')
 style.textContent='html[data-theme=dark] body.legacy-light{background:#0f1c2c;color:#e2efff}html[data-theme=dark] .legacy-light :is(.card,.panel,details,.block,.pane,.wrap,section.box){background-color:#142336;border-color:#34475a;color:#e3effb}html[data-theme=dark] .legacy-light :is(p,small,.hint,.muted,.sub,.note,.legend,.cap,.tag,.desc,th){color:#aac5dc}html[data-theme=dark] .legacy-light :is(th,.note,.tag){background-color:#1d3045}html[data-theme=dark] .legacy-light :is(input:not([type=range]),textarea,select,button:not(.primary,.on,.sel,.active)){background-color:#21364d;color:#eaf2ff;border-color:#405571}html[data-theme=dark] .legacy-light a{color:#62e3cd}'
 document.head.append(style)
 if(!document.querySelector('#inspector')&&!['Atlas','Stiffness','Actuator','Runbook','Logger','Lab3D'].some(t=>location.pathname.endsWith('/'+t+'.html'))){
  const prior=getComputedStyle(document.body||document.documentElement).backgroundColor.match(/\d+/g)
  if(document.body&&prior&&+prior[0]>196&&!document.querySelector('[data-own-theme]'))document.body.classList.add('legacy-light')
 }
 addEventListener('message',e=>{if(e.source===parent&&e.data?.studio===1&&e.data.action==='theme')document.documentElement.dataset.theme=e.data.value==='light'?'light':'dark'})
 if(!standalone&&window.__MM_MODULE__!=="Workbench")addEventListener('keydown',e=>{
 if((e.metaKey||e.ctrlKey)&&e.key==='k'){e.preventDefault();parent.postMessage({kind:'palette'},'*')}
 if(!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)&&e.key.toLowerCase()==='f')parent.postMessage({kind:'pressF'},'*')
 })
})()
if(window!==window.parent)window.addEventListener('message',e=>{
 if(e.source!==window.parent||e.data?.kind!=='sharedControls')return
 const controls=e.data.settings
 if(!controls||typeof controls!=='object'||window.applySharedSettings)return
 if(window.__MM_MODULE__==='Design'&&Number.isInteger(controls.seed))return window.restore({settings:controls})
 for(const [id,value] of Object.entries(controls)){
  const input=document.getElementById(id)
  if(!input||input.disabled)continue
  if(input.type==='checkbox'&&typeof value==='boolean')input.checked=value
  else if(input.tagName==='SELECT'&&[...input.options].some(o=>o.value===String(value)))input.value=value
  else if(['number','range'].includes(input.type)&&Number.isFinite(+value)&&Math.abs(+value)<=1e6&&(!input.min||+value>=+input.min)&&(!input.max||+value<=+input.max))input.value=value
  else continue
  for(const type of ['input','change'])input.dispatchEvent(new Event(type,{bubbles:true}))
 }
})
