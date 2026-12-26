/*!
 * MicroMotion atlas-data.mjs — canonical 9-family micro/nanorobot prototype registry
 * Pass 8, 26 December 2026. Family ids are the vault.js FAMILIES enum, verbatim.
 *
 * Every defaultLabConfig is a micromotion.labconfig/1 object and is checked by
 * verify-pass8.mjs against vault.js validateLabConfig. Quantities use vault UNITS;
 * quantities vault has no unit for (kg, N s/m, V/m) are plain SI numbers, as in
 * Pass 6 capsuleLabConfig.
 *
 * Honesty: every family carries an honestDisclaimer. Nothing here claims bench
 * validation; the numbers are starting points for a prototype, not measurements.
 */

export const ATLAS_VERSION = "atlas-data/1.0.0";
export const CONFIG_SCHEMA = "micromotion.labconfig/1";
export const FAMILIES = Object.freeze(["helical", "capsule", "swarm", "janus", "bubble", "acoustic", "gripper", "cilia", "shape-memory"]);

const Q = (value, unit) => ({ value, unit });
const SEED = () => ({ algorithm: "xoshiro128**", value: 8388 });

function cfg(module, family, parameters, environment, solver) {
  return { schema: CONFIG_SCHEMA, module, family, parameters, environment, solver, seed: SEED(), faults: [] };
}

const deepFreeze = (o) => {
  if (o && typeof o === "object" && !Object.isFrozen(o)) { Object.freeze(o); for (const v of Object.values(o)) deepFreeze(v); }
  return o;
};

export const ATLAS = deepFreeze([
  {
    id: "helical",
    name: "Helical magnetic microswimmer",
    scaleRegime: "micro (5–500 µm length)",
    reynoldsRange: "1e-6 – 1e-2 (Stokes regime)",
    actuationHardware: "3-axis Helmholtz coil pair set, rotating field 1–20 mT, 1–100 Hz",
    trackingModality: "Top-down microscope video + centroid tracker (Tracker)",
    topFailureModes: ["Step-out: drive above the synchronous frequency, swimmer wobbles and net speed collapses", "Wall/boundary attraction and sticking in narrow channels", "Brownian drift dominating at the smallest sizes"],
    honestDisclaimer: "Axial resistive-force theory (RFT) with a fitted head drag; step-out ~33.2 Hz is the model value at 6 mT, 2.5 mPa·s, not a measured bench value.",
    defaultLabConfig: cfg("Live", "helical", {
      driveFrequency: Q(18, "Hz"), fieldStrength: Q(6, "mT"), viscosity: Q(2.5, "mPa.s"),
      helixPitch: Q(13, "um"), helixRadius: Q(3, "um"), turns: 4, bodyLength: Q(60, "um"),
      flowSpeed: Q(12, "um/s"),
    }, { medium: "water", organ: "channel", pH: 7.0 }, { name: "helical-rft", version: "axial-rft/1", stepRateHz: 1000, integrator: "kinematic RFT", precision: "float64" }),
    designFactors: { factors: [
      { name: "driveFrequency", unit: "Hz", levels: [5, 10, 18, 25, 33] },
      { name: "fieldStrength", unit: "mT", levels: [3, 6, 10] },
      { name: "viscosity", unit: "mPa.s", levels: [1, 2.5, 10] },
    ], design: "full factorial 5×3×3 = 45 runs, 3 repeats", response: "axial speed (µm/s)" },
    runbookChecks: [
      "Coil calibration: gaussmeter at workspace centre, field within ±5 % of setpoint",
      "Camera scale: stage micrometer, record µm/px",
      "Fluid temperature recorded (viscosity is temperature dependent)",
      "Sweep frequency through expected step-out and log the speed peak",
    ],
    faultPreset: { type: "blur", length: 9, fromT: 2.0, toT: 3.0, note: "motion blur during fast rotation" },
  },
  {
    id: "capsule",
    name: "Vibro-impact capsule robot",
    scaleRegime: "meso (10–30 mm length)",
    reynoldsRange: "not applicable (dry/lubricated frictional contact)",
    actuationHardware: "Internal oscillating mass (voice-coil or eccentric motor), 10–60 Hz, drive force tens of mN",
    trackingModality: "Side-view video of capsule shell + onboard accelerometer (Logger)",
    topFailureModes: ["Backward drift when backward friction exceeds forward friction margin", "Sticking on wet or compliant mucosa", "Period-doubling / chaotic windows that reverse progression"],
    honestDisclaimer: "Two-mass nonsmooth model (Pass 6) with Coulomb/Stribeck friction; mucosal contact is a friction coefficient, not a measured tissue model.",
    defaultLabConfig: cfg("Capsule", "capsule", {
      internalMassKg: 0.003, shellMassKg: 0.01, spring: Q(48, "N/m"), damperNsPerM: 0.22,
      driveForce: Q(65, "mN"), driveFrequency: Q(20, "Hz"), bumperGap: Q(1.5, "mm"),
      bumperStiffness: Q(1500, "N/m"), muForward: 0.28, muBackward: 0.28, bodyLength: Q(25, "mm"),
    }, { medium: "mucosa (dry friction model)", organ: "colon", boundary: "one-sided bumper" }, { name: "capsule-nonsmooth", version: "capsule-nonsmooth/1.0.0", stepRateHz: 20000, integrator: "RK4 + event bisection", precision: "float64" }),
    designFactors: { factors: [
      { name: "driveFrequency", unit: "Hz", levels: [10, 15, 20, 30, 40] },
      { name: "driveForce", unit: "mN", levels: [40, 65, 90] },
      { name: "surface", levels: ["dry phantom", "lubricated phantom"] },
    ], design: "full factorial 5×3×2 = 30 runs, 5 repeats", response: "net progression speed (mm/s)" },
    runbookChecks: [
      "Weigh internal mass and shell separately",
      "Measure spring stiffness from static deflection",
      "Incline test to estimate static friction on each surface",
      "Accelerometer sample rate ≥ 2 kHz for impact detection",
    ],
    faultPreset: { type: "friction-jump", atSimTime_s: 2.5, muBackwardDelta: 0.1, note: "mucosal friction change mid-run" },
  },
  {
    id: "swarm",
    name: "Magnetic particle swarm",
    scaleRegime: "micro (1–20 µm particles, mm-scale collective)",
    reynoldsRange: "1e-7 – 1e-3",
    actuationHardware: "Rotating / oscillating magnetic field, 1–15 mT",
    trackingModality: "Microscope video, collective centroid + spread",
    topFailureModes: ["Irreversible aggregation", "Swarm break-up under flow", "Uneven field gradient across the workspace"],
    honestDisclaimer: "Illustrative dipole–dipole + Stokes drag particle model; no hydrodynamic lubrication correction.",
    defaultLabConfig: cfg("Swarm", "swarm", {
      particleCount: 200, particleDiameter: Q(5, "um"), fieldStrength: Q(8, "mT"),
      driveFrequency: Q(5, "Hz"), viscosity: Q(1, "mPa.s"),
    }, { medium: "water", organ: "channel" }, { name: "swarm-particles", version: "swarm/0.1", stepRateHz: 500, integrator: "overdamped Euler", precision: "float64" }),
    designFactors: { factors: [
      { name: "fieldStrength", unit: "mT", levels: [4, 8, 12] },
      { name: "driveFrequency", unit: "Hz", levels: [1, 5, 10] },
      { name: "particleCount", levels: [50, 200, 500] },
    ], design: "full factorial 3×3×3 = 27 runs, 3 repeats", response: "collective speed and spread" },
    runbookChecks: ["Sonicate suspension before loading", "Check aggregation under microscope at t = 0", "Record field uniformity map"],
    faultPreset: { type: "occlusion", kind: "mucus", fromT: 1.5, toT: 2.5, note: "mucus clump hides part of the swarm" },
  },
  {
    id: "janus",
    name: "Janus catalytic micromotor",
    scaleRegime: "micro (1–10 µm)",
    reynoldsRange: "1e-6 – 1e-4",
    actuationHardware: "Chemical fuel (e.g. H2O2) or light; optional magnetic steering layer",
    trackingModality: "Microscope video, MSD analysis",
    topFailureModes: ["Fuel depletion over time", "Bubble pinning on the catalytic cap", "Surface contamination killing catalysis"],
    honestDisclaimer: "Self-diffusiophoretic / bubble propulsion reduced to an effective speed; catalytic chemistry is not modelled.",
    defaultLabConfig: cfg("Nano", "janus", {
      particleDiameter: Q(2, "um"), fuelConcentrationPct: 5, temperature: Q(25, "degC"), viscosity: Q(1, "mPa.s"),
    }, { medium: "aqueous H2O2", organ: "channel" }, { name: "janus-effective", version: "janus/0.1", stepRateHz: 200, integrator: "active Brownian", precision: "float64" }),
    designFactors: { factors: [
      { name: "fuelConcentrationPct", levels: [1, 5, 10] },
      { name: "particleDiameter", unit: "um", levels: [1, 2, 5] },
    ], design: "full factorial 3×3 = 9 runs, 5 repeats", response: "mean speed and MSD slope" },
    runbookChecks: ["Fresh fuel batch, record age", "Confirm half-coating under SEM on a sample", "Record at ≥ 30 fps for MSD"],
    faultPreset: { type: "noise", sigma: 18, fromT: 1.0, toT: 2.0, note: "low-light sensor noise" },
  },
  {
    id: "bubble",
    name: "Bubble-propelled microrobot",
    scaleRegime: "micro to meso (10 µm – 1 mm)",
    reynoldsRange: "1e-5 – 1e-1",
    actuationHardware: "Catalytic gas generation or acoustic bubble oscillation",
    trackingModality: "High-speed video (bubble release rate)",
    topFailureModes: ["Bubble jet direction instability", "Surfactant dependence", "Fuel exhaustion"],
    honestDisclaimer: "Momentum-flux estimate from bubble release rate; jet unsteadiness not resolved.",
    defaultLabConfig: cfg("Nano", "bubble", {
      bodyLength: Q(50, "um"), fuelConcentrationPct: 10, bubbleRateHz: 100, viscosity: Q(1, "mPa.s"),
    }, { medium: "aqueous H2O2 + surfactant", organ: "channel" }, { name: "bubble-momentum", version: "bubble/0.1", stepRateHz: 1000, integrator: "impulse train", precision: "float64" }),
    designFactors: { factors: [
      { name: "fuelConcentrationPct", levels: [5, 10, 15] },
      { name: "bodyLength", unit: "um", levels: [20, 50, 100] },
    ], design: "full factorial 3×3 = 9 runs, 3 repeats", response: "speed (µm/s)" },
    runbookChecks: ["High-speed camera ≥ 1000 fps for bubble counting", "Record surfactant type and concentration"],
    faultPreset: { type: "occlusion", kind: "bubble", fromT: 1.0, toT: 1.8, note: "released bubble occludes the marker" },
  },
  {
    id: "acoustic",
    name: "Acoustically driven microrobot",
    scaleRegime: "micro (1–100 µm)",
    reynoldsRange: "1e-6 – 1e-3",
    actuationHardware: "Piezoelectric transducer, 10 kHz – 5 MHz, standing-wave chamber",
    trackingModality: "Microscope video",
    topFailureModes: ["Resonance drift with temperature", "Streaming-flow artefacts", "Node migration trapping"],
    honestDisclaimer: "Primary radiation force and streaming treated with lumped coefficients; chamber modes not solved.",
    defaultLabConfig: cfg("Actuator", "acoustic", {
      acousticFrequency: Q(1e6, "Hz"), driveVoltage: Q(10, "V"), bodyLength: Q(10, "um"), viscosity: Q(1, "mPa.s"),
    }, { medium: "water", organ: "channel" }, { name: "acoustic-lumped", version: "acoustic/0.1", stepRateHz: 2000, integrator: "time-averaged force", precision: "float64" }),
    designFactors: { factors: [
      { name: "driveVoltage", unit: "V", levels: [2, 5, 10] },
      { name: "acousticFrequency", unit: "Hz", levels: [0.8e6, 1e6, 1.2e6] },
    ], design: "full factorial 3×3 = 9 runs, 3 repeats", response: "speed (µm/s)" },
    runbookChecks: ["Impedance sweep to find resonance", "Record chamber temperature", "Tracer particles to visualise streaming"],
    faultPreset: { type: "glare", fromT: 2.0, toT: 2.6, note: "specular reflection from transducer housing" },
  },
  {
    id: "gripper",
    name: "Microgripper",
    scaleRegime: "micro to meso (100 µm – 5 mm)",
    reynoldsRange: "1e-4 – 1 (fluid) / contact dominated",
    actuationHardware: "Magnetic torque, thermal or electrostatic actuation",
    trackingModality: "Microscope video of jaw opening + force estimate",
    topFailureModes: ["Stiction on release", "Jaw fatigue / plastic set", "Payload slip"],
    honestDisclaimer: "Beam-bending jaw model; contact adhesion is a single lumped force.",
    defaultLabConfig: cfg("Actuator", "gripper", {
      jawLength: Q(500, "um"), jawStiffness: Q(2, "N/m"), actuationField: Q(10, "mT"), gripForce: Q(0.05, "mN"),
    }, { medium: "water", organ: "channel" }, { name: "gripper-beam", version: "gripper/0.1", stepRateHz: 1000, integrator: "quasi-static", precision: "float64" }),
    designFactors: { factors: [
      { name: "actuationField", unit: "mT", levels: [5, 10, 20] },
      { name: "jawLength", unit: "um", levels: [250, 500, 1000] },
    ], design: "full factorial 3×3 = 9 runs, 5 repeats", response: "grip force and release success rate" },
    runbookChecks: ["Calibrate jaw opening vs field", "Release test on 10 payloads", "Inspect jaws for set after cycling"],
    faultPreset: { type: "freeze", fromT: 1.2, toT: 1.7, note: "camera freeze during grasp" },
  },
  {
    id: "cilia",
    name: "Artificial cilia carpet",
    scaleRegime: "micro (10–100 µm cilia)",
    reynoldsRange: "1e-5 – 1e-2",
    actuationHardware: "Rotating magnetic field or pneumatic/electrostatic drive",
    trackingModality: "Side-view video of beat envelope + tracer particles",
    topFailureModes: ["Metachronal wave breakdown", "Cilia collapse / clumping", "Low net transport"],
    honestDisclaimer: "Each cilium is a slender-body beat with prescribed kinematics; fluid–structure coupling is one-way.",
    defaultLabConfig: cfg("Live", "cilia", {
      ciliumLength: Q(40, "um"), beatFrequency: Q(10, "Hz"), fieldStrength: Q(10, "mT"), viscosity: Q(1, "mPa.s"), ciliaCount: 64,
    }, { medium: "water", organ: "channel" }, { name: "cilia-slender", version: "cilia/0.1", stepRateHz: 1000, integrator: "prescribed beat", precision: "float64" }),
    designFactors: { factors: [
      { name: "beatFrequency", unit: "Hz", levels: [2, 5, 10, 20] },
      { name: "ciliumLength", unit: "um", levels: [20, 40, 80] },
    ], design: "full factorial 4×3 = 12 runs, 3 repeats", response: "tracer transport speed" },
    runbookChecks: ["Confirm cilia upright before run", "Seed tracers, record density", "Side-view focus on beat plane"],
    faultPreset: { type: "blur", length: 7, fromT: 0.8, toT: 1.4, note: "beat blur at high frequency" },
  },
  {
    id: "shape-memory",
    name: "Shape-memory alloy / polymer actuator",
    scaleRegime: "meso (1–20 mm)",
    reynoldsRange: "not applicable (solid actuator)",
    actuationHardware: "Joule heating (current pulse) or laser; passive cooling",
    trackingModality: "Video of deflection + thermocouple",
    topFailureModes: ["Slow cooling limits cycle rate", "Thermal damage to surrounding tissue", "Training drift over cycles"],
    honestDisclaimer: "First-order thermal + phase-fraction model; transformation temperatures are nominal datasheet values.",
    defaultLabConfig: cfg("Actuator", "shape-memory", {
      wireLength: Q(10, "mm"), driveCurrent: Q(200, "mA"), cycleFrequency: Q(0.5, "Hz"), ambientTemperature: Q(25, "degC"),
    }, { medium: "air / water", organ: "channel" }, { name: "sma-thermal", version: "sma/0.1", stepRateHz: 500, integrator: "lumped thermal RK4", precision: "float64" }),
    designFactors: { factors: [
      { name: "driveCurrent", unit: "mA", levels: [100, 200, 300] },
      { name: "cycleFrequency", unit: "Hz", levels: [0.1, 0.5, 1] },
    ], design: "full factorial 3×3 = 9 runs, 5 repeats", response: "stroke and cycle time" },
    runbookChecks: ["Measure resistance at room temperature", "Thermocouple on actuator", "Limit duty cycle to avoid overheating"],
    faultPreset: { type: "noise", sigma: 10, fromT: 3.0, toT: 4.0, note: "sensor noise on deflection trace" },
  },
]);

const BY_ID = new Map(ATLAS.map((f) => [f.id, f]));

/** Look up a family record (frozen). Throws on unknown id. */
export function getFamily(id) {
  const f = BY_ID.get(id);
  if (!f) throw new RangeError("unknown family " + String(id));
  return f;
}

/** Fresh mutable copy of a family's default LabConfig. */
export function defaultConfigFor(id) {
  return structuredClone(getFamily(id).defaultLabConfig);
}

/** Compact card list for the Atlas UI. */
export function atlasCards() {
  return ATLAS.map(({ id, name, scaleRegime, reynoldsRange, actuationHardware, trackingModality }) =>
    ({ id, name, scaleRegime, reynoldsRange, actuationHardware, trackingModality }));
}

/**
 * Bridge v2 snapshot payload for an Atlas card: what the shell stores when the user
 * presses "Save trial" on a family. Shape matches bridge.js snapshot.data.
 */
export function atlasSnapshot(id) {
  const f = getFamily(id);
  return { module: "Atlas", fidelity: "config", stateVersion: 1, config: defaultConfigFor(id),
    state: { family: f.id, faultPreset: structuredClone(f.faultPreset) }, capturedAt: new Date().toISOString() };
}

/** Presets handed to Design / Runbook / Challenge for a family. */
export function presetsFor(id) {
  const f = getFamily(id);
  return structuredClone({ designFactors: f.designFactors, runbookChecks: f.runbookChecks, faultPreset: f.faultPreset });
}
