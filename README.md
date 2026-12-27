# MicroMotion Studio

[Live laboratory](https://micromotion-lab-studio.hareeshwarr.chatgpt.site/) · [Validation instruments](https://micromotion-lab-studio.hareeshwarr.chatgpt.site/validation) · [Documentation](docs/README.md) · [Walkthrough](WALKTHROUGH.md)

MicroMotion is a browser-based laboratory for exploring small-scale robots, designing experiments and comparing simulated responses with measurements. The lab runs locally with Node.js 24. GPU acceleration through the included Colab notebook is optional.

![Capsule design search showing simulated yield under matched input variation](docs/verification/renders/check1440-validation.png)

## Try the validation lab

1. Open [Design search](https://micromotion-lab-studio.hareeshwarr.chatgpt.site/validation), choose **Damping dominates** and run **Search designs**. Compare the ranking with uniform variation.
2. Select **Simulate selected design** to inspect motion against a compliant stop. Halve the timestep and compare the amplitude and peak load.
3. In **Signal quality**, compare a clean trace with the second-harmonic example. Both show almost the same fitted peak, but the residuals reveal the distortion.
4. Use **Bench trials** for a randomised three-design study. Export its summary through **Study record** and keep raw recordings separately.

See the [verification kit](docs/verification/README.md) for test inputs, sensor requirements and limits. The capsule results are simulations. Physical validation remains open.

## Architecture and previous releases

Research app for simulation, measurement and testing. Hosted visitor identity comes from Sites. Guest records use IndexedDB on one browser profile. Signed-in records use the per-site identity and database. Guest records are separate and do not transfer when signing in. For local development the loopback adapter uses a single local user. Keep it private to your machine. Do not expose that adapter directly on a network. Add load tests and usage monitoring before a large rollout.

## Robot library and numerical tests

The robot library and component directory use src/library.js. Each part defines a response metric and sweep variable. Parameter edits stay in the page URL. ComponentBench, ParticleBench and SolverBench snapshots use the Trial vault. User measurement files never enter the solver URL or saved state.

The solver worker loads MuJoCo 4.2.0 only for an axial test. The service worker caches the engine for later offline use. The MJCF export specifies the passive system. Reproduce the applied force with the time function in src/benchmark.js. MuJoCo integrates a joint with internal spring and damping. Rapier samples those forces explicitly. This comparison includes discretisation choices, and there is no reference to measured hardware unless a user adds it.

Run npm run build, npm test, npm run test:library and npm run offline. Blender rendering sources for the concept art are in artwork/. The public/models folder contains the finished transparent WebP renders.

## Version 5

The experiment studio lives at /tools/Workbench. Add ?view=logger, overlay, actuator, capsule, lab3d, confound, atlas, runbook or tour to select a panel. This is a separate instrument from /tools/Lab3D. Its 20 Hz event-driven reference, pressure schedules and stiffness data are distinct from the original Rapier experiment. The two atlases have different taxonomies. The new atlas links each family to an experimental configuration and runbook. Only the capsule has an event-driven 3D replay.

The new studio uses the supplied pass 6–8 and pass 12 modules and Three r188, isolated from the original scene. The styles and parent messaging use the supplied stylesheet and protocol v2. The pass 9 public cache is populated from the build manifest. The server sends per-route OpenGraph metadata and a report-only CSP. Users can still access their older IndexedDB records. New guest snapshots use the supplied trial vault. Account records still use the hosted database. Runbook edits also persist locally. Settings links intentionally omit trial data and free text.

For a full numerical check, run npm run test:station. To regenerate station/reference.json, use npm run reference before rebuilding. The supplied solver computes the reference sweep, generated regression data and default trace samples. Changed parameters trigger fresh calculations. The browser can also recompute both default benchmarks. Imported residuals use up to 4,096 resampled points. All measurements used by the stiffness model are synthetic.

## Workbench edition

See WALKTHROUGH.md for a short bench demonstration. Start at / for the robot library, /workbench for the 3D workbench or /tools for all 21 instruments. The original helix simulator is at /simulator. Use Ctrl+K or Cmd+K to search and F for the guided studio tour on the hub or in Experiment studio and for presentation mode elsewhere. The sun and moon control switches the theme.

The browser runs Three.js with a WebGPU or WebGL 2 backend and a schematic Canvas fallback. The worker targets 5,000 numerical steps per simulated second. Rapier supplies rigid-body integration where available. A CPU fallback is labelled. There are nine reduced model families. The GI model uses axial contact and eight radial XPBD chamber constraints. The virtual marker is a synthetic projection. It is independent of imported geometry, which is a local visual overlay. The separate 10,000-oscillator model uses mean-field phase coupling and deterministic replay. Playback speed and FPS depend on the device. These are educational tools without hardware, biological or clinical validation.

Use npm run offline after building to generate outputs/offline. Extract the complete offline distribution and run python Start.py with Python 3. It serves local files on 127.0.0.1 port 8765. External articles, online refreshes and cloud accounts require connectivity. Browser permissions and compatible devices are needed for hardware acquisition. The hosted service worker preloads only public resources where browser policy permits. Export records before clearing browser storage.

## Run locally

Use Node 24 and npm. Run `npm ci`, `npm run build`, `npm test` and `npm run dev`. The development adapter uses SQLite in data.sqlite and listens on 127.0.0.1 port 3000. Restart after rebuilding. A hosted Worker uses a separate D1 database. The schema is in drizzle. No paid AI, remote compute or GPU service is required.

## Implementation

- model.js computes the force-free, axial helix model used for immediate input feedback and server recomputation. The head drag and magnetic moment are approximations. The 3D body and particle streams are schematic. The frame follows the swimmer. Low frame rates or fast playback can alias rotation.
- worker.js handles persistent records, sweeps, trajectory access, fault simulations and Europe PMC queries. Model outputs are recomputed on save. Metadata, records and analysis are JSON. Signed-in records belong to the corresponding hosted user. Saved runs include the response curve. Saved notes can point to other records. Notebook exports supply a JSON backup. Videos stay in the browser. Import XY CSV only if authorised to store its coordinates on the site.
- The 20 source tracks are from S. Sontakke’s CC0 deposits 10.6084/m9.figshare.33424420.v2 and 10.6084/m9.figshare.33389575.v1. The other eight are available in the trajectory explorer. The extension samples differences of three-frame means directly using the exact stationary Gaussian covariance and paired noise draws. The seed is 2808388. The camera drift term is the elapsed time between the two means times the drift rate. See instruments/Findings.md for the earlier full-sequence study.
- The specialty modules in instruments run as isolated documents loaded on demand. Their browser controls are session state. A snapshot preserves reported results and settings. All 21 instruments support reopening current snapshots. Earlier generic summaries may lack the data to reconstruct a trial. Local videos and meshes are excluded. Long datasets may have record limits. The 3D lab retains 50 Hz replay frames and offers 500 Hz channels in the direct CSV before restoration. Browser measurements and study results have different units and error models.
- The worker packs assets into a single ES module with esbuild. The project uses Three.js, Rapier, Inter and Lucide. Their licences are in public. Other attributions are included with the corresponding instruments.

## Robust design search

Visit /design to search integer field strengths and frequencies under uncertain viscosity, flow and applied field strength. With the default controls there are 253,440 geometry, drive and nominal field settings within the axial length cap. The search uses the monotonic step-out relation to count all synchronous settings that meet the speed target under the model's least favourable conditions. It checks a reserve below the worst-case step-out frequency. Results are model predictions. Hydrodynamic interactions near walls, device tolerances, heating, transient dynamics and fabrication feasibility are outside the model.

A reproducible exploration starts at 18 Hz and 6 mT. Save the baseline run, open Design search, inspect the candidate and choose Save as run. Compare the two in Compare. Increase the uncertainty and observe which settings no longer meet the target. To discuss with a panel, separate model predictions from physical observations and describe what you would measure to test the design.
