import { runConfoundingSandbox } from "../pass6/confounding-sandbox.mjs";
self.onmessage = (e) => {
  const t0 = performance.now();
  try {
    const sandbox = runConfoundingSandbox(e.data || {});
    self.postMessage({ type: "done", sandbox, ms: performance.now() - t0 });
  } catch (err) {
    self.postMessage({ type: "error", message: String((err && err.message) || err) });
  }
};
