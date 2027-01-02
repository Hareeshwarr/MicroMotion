# MicroMotion Studio

[Vercel pilot](https://micromotion-lab-preview.vercel.app/) · [Project sync](https://micromotion-lab-preview.vercel.app/sync) · [Original laboratory](https://micromotion-lab-studio.hareeshwarr.chatgpt.site/) · [Validation instruments](https://micromotion-lab-studio.hareeshwarr.chatgpt.site/validation) · [Documentation](docs/README.md) · [Walkthrough](WALKTHROUGH.md)

MicroMotion is a browser-based laboratory for exploring small-scale robots, designing experiments and comparing simulated responses with measurements. The lab runs locally with Node.js 24. GPU acceleration through the included Colab notebook is optional.

## v82 · Ink on white and Carbon

[Ink on white](https://micromotion-lab-preview.vercel.app/?theme=light) is the default. [Carbon](https://micromotion-lab-preview.vercel.app/?theme=dark) carries the dark theme through the motion gallery, research pages, workspace and instrument controls. Use the sun or moon button to save your preference. Shared theme links apply only to the linked page.

The monochrome particle treatment is limited to the homepage illustration. Diagnostic plots and fault colours keep their own scales.

## v81 · Research and experiments

The [homepage](https://micromotion-lab-preview.vercel.app/) pairs interactive motion illustrations with selected studies. [Compare eight measured microswimmer tracks](https://micromotion-lab-preview.vercel.app/research#hubNote) and open the chosen measurement window in the analysis tool.

[Data provenance, interaction guide and verification](RELEASE-v81.md)

## v80 · Daylight and Graphite

[Daylight](https://micromotion-lab-preview.vercel.app/?theme=light) and [Graphite](https://micromotion-lab-preview.vercel.app/?theme=dark) share a copper drawing, quieter surfaces and locally hosted display type. The theme button remembers your choice.

[Design notes, font credit and verification](RELEASE-v80.md)

## v79 · Find tools and resume a study

Open [a study in the workspace](https://micromotion-lab-preview.vercel.app/workspace?study=helix), switch between nano, micro and millimetre models, or use the new [direct tool links](https://micromotion-lab-preview.vercel.app/#platform). The command palette includes favourites and recent tools. The paper reader keeps your place on mobile.

[Walkthrough and verification](RELEASE-v79.md)

## v78 · Follow citations between papers

Open the [capsule study](https://micromotion-lab-preview.vercel.app/research/library?record=10.1007%2Fs11071-025-12175-z) and follow **Explore 3 citation links** to the [citation graph](https://micromotion-lab-preview.vercel.app/research/graph?doi=10.1007%2Fs11071-025-12175-z&mode=citations). Select a paper and choose **Focus this record** to trace references in either direction. JSON exports include the source, retrieval date and citing and cited DOIs.

[Data coverage, limitations and optional production refresh](RELEASE-v78.md)

## v77 · Inspect a simulated camera fault

[Try Bench check](https://micromotion-lab-preview.vercel.app/research/exeter/analysis#bench) and select **Try sample trace**. Inspect a missing interval and a 0.320 s camera freeze. You can also send measurements directly from Video tracker, find instruments by [workflow](https://micromotion-lab-preview.vercel.app/tools), or [open a research experiment](https://micromotion-lab-preview.vercel.app/research?collection=ready).

[Illustrated walkthrough and verification](RELEASE-v77.md)

## v76 · From video to bench review

Open the [workspace](https://micromotion-lab-preview.vercel.app/workspace) and select **Track a marker**. Run the practice recording, download **Audit CSV** and open [Bench check](https://micromotion-lab-preview.vercel.app/research/exeter/analysis#bench). The overlay keeps rejected measurements out of the error calculation. Download **Residuals CSV** to trace each comparison back to the original recording.

The [illustrated audit](AUDIT-v76.md) covers the search and mobile changes, a corrected inverse-design ranking, cache updates and the limits of the synthetic example.

## v75 · Inverse design

[Find an assembly for a target response](https://micromotion-lab-preview.vercel.app/robots/inverse). Set a target band, choose adjustable inputs and compare designs under simulated variation. Open an alternative in Robot studio with the original design as its baseline. See the [worked capsule example and methods](RELEASE-v75.md).

## v74 · Project designs

Save an assembly and its baseline inside a [research project](https://micromotion-lab-preview.vercel.app/projects). Open [Saved designs](https://micromotion-lab-preview.vercel.app/robots/designs) to compare project revisions or attach a standalone design. Move the project through JSON export or explicit Project sync. See the [transfer guide](RELEASE-v74.md).

## v73 · Engineering studio

[Open Robot studio](https://micromotion-lab-preview.vercel.app/robots/explorer) to swap components, inspect a section and compare responses. [Saved designs](https://micromotion-lab-preview.vercel.app/robots/designs) includes three example comparisons. Start with the capsule shuttle to see how material density can change clearance at a fixed mass. Standalone revisions stay in this browser. Export design JSON for a portable copy. See the [walkthrough and model limits](RELEASE-v73.md).

## v71–72 · Research workspace

[Open the paper library](https://micromotion-lab-preview.vercel.app/research/library?tab=ready) to run a published-method check, bookmark a source or follow a topic. [Read the comparison guide](RELEASE-v72.md) for a camera sampling example, local replay, dataset provenance and privacy limits.

## v70 laboratory

[Visit the public homepage](https://micromotion-lab-preview.vercel.app/) to explore the platform, or [open the workspace](https://micromotion-lab-preview.vercel.app/workspace) to resume a study or project. See the [v70 guide](RELEASE-v70.md) for navigation, privacy and browser checks.

[Open the robot studio](https://micromotion-lab-preview.vercel.app/robots/explorer) to inspect assemblies and compare model inputs. [Search the research hub](https://micromotion-lab-preview.vercel.app/research) for the related evidence. See the [v69 walkthrough and test guide](RELEASE-v69.md) for a capsule study, response curves and current limitations.

## Project sync

The [Vercel pilot](https://micromotion-lab-preview.vercel.app/) supports local projects and optional cloud storage. Choose **My lab → Project sync** to upload or download a project. Raw recordings and trials stay on the device. Email confirmation on the pilot is limited to Supabase team members until a custom sender is configured.

- [Project sync guide](RELEASE-v68.md) covers the London workspace, account isolation and two-device checks.
- [Hosting guide](MIGRATION.md) covers Vercel packaging and rollback.
- [Lab tour](RELEASE-v66.md) covers the Exeter simulation and CSV study workflow.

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

For the portable Vercel build, use Node 24, Python 3 and a POSIX shell. From the repository root run

```sh
npm ci
npm ci --prefix qa/optics
npm ci --prefix hosting/client
npm run test:preview
```

The portable build runs without cloud credentials. To enable a default workspace, follow the [Supabase setup guide](RELEASE-v68.md).

### Original Sites build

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

## Research bench and investigations

Start at /investigations to follow eight cross-tool protocols. The active step is scoped to the browser tab. Observations and source bookmarks use local browser storage regardless of login. Instrument records remain separate. Do not use identifying information. Export the report and retain original measurements separately.

See /research/plan (site/roadmap.mjs) for the revised priorities, limitations and concrete next checks, and /research/sources for the cited catalog. The registry describes suggested uses of third-party software. Listing a repository does not install or execute it.

- /research/exeter/attribution uses a seeded Latin hypercube and four matched arms per configuration. The reference can be rebuilt with node attribution-test.mjs --reference.
- /research/trajectories compares time-averaged squared displacement at the same physical lag after temporal decimation. The two Sontakke groups have different confinement conditions.
- /research/sensitivity uses independent bounded uniforms and Jansen squared differences across the full model library. The estimator is implemented in src/effects-core.js and tested against analytical additive and interaction-only functions. Reference DOI 10.1016/S0010-4655(98)00154-4.
- MCAP exports use @mcap/core with JSON messages, JSON schemas and a relative nanosecond clock from the first sample. These timestamps do not establish physical synchronization. See public/mcap-licenses.txt.

After building, run node field-test.mjs, node attribution-test.mjs, node trajectories-test.mjs, node atlas-lab-test.mjs and node pages-test.mjs. The field test reads MCAP files back and checks every message, channel and timestamp against the inputs.

## Research workflow through v32

- At /research/world the offline map uses 42 publication–institution associations from Europe PMC, covering 40 distinct DOIs and 18 institutions. Topic labels and approximate campus positions are curated. The Natural Earth public-domain land layer is derived from world-atlas 2 at 1:110 million. A pin represents a reported affiliation. It does not establish endorsement, research leadership or a complete census. Europe PMC refresh is optional and updates global counts and recent metadata independently of pins. Automatic refresh runs every 15 minutes in a visible tab when enabled. Only the last result set is cached locally.
- At /research/graph the graph uses explicit metadata edges alongside rule-based suggestions. Filter to metadata for provenance checks. Dataset discovery uses DataCite metadata. DOI resolution uses Crossref, Europe PMC for missing abstracts, and DataCite. Read the publisher terms and verify references independently before reuse.
- At /research/experiment the curated DOI examples cover the 300 Hz Bickerdike supplementary video, Zhang pulse conditions, the Najafi–Golestanian mobility model and two Sontakke track series. The timing example uses an ideal cosine and the nearest frequency folded into the Nyquist interval. The underlying video is not ingested. The demonstration shows why sampling can hide motion.
- For another DOI, review candidate values and their surrounding text. The parser identifies decimal quantities with selected units. It cannot infer whether a number is an input, a baseline, or a result. Apply compatible values manually and check the sign, scale and protocol. Export JSON for parameters, applied excerpts, observations, arrays and comparison data, or Markdown for a brief report. Check exports before sharing. The app does not upload pasted excerpts. No example establishes lab validation.
- Run node world-test.mjs and npm run build followed by node pages-test.mjs. Install the optional full lab cache from My lab while connected for offline access. Remote metadata refresh requires connectivity.

## Optical acquisition and repeatability through v35

1. Open /bench/capture. Enter the nominal drive and camera settings. Review the alias, rectangular exposure model and amplitude factor. Freeze a reference before measuring. Download the plan JSON to move it between devices. Freezing creates a fresh ID and leaves older saved runs in local storage.
2. Open /bench/signal. Use a practice trace or import a single channel from CSV. Supported timestamp headers are time_s, second, time_ms and t_s. Supported scalar headers include signal, value, position_mm, x_um, position_um and voltage_v. Tracker Bench CSV is supported. Use 24–20,000 increasing timestamps. A practice signal uses a deterministic seed and carries its synthetic source label through JSON and CSV. Save each run locally or export it with samples as JSON.
3. Open /bench/repeats. The worker recomputes peaks and flags from samples. Groups are split by frozen plan and synthetic versus imported provenance. Review every run, including missing-frame and flat-trace cases. You can delete a local run after confirming in its expanded row. Export JSON for reanalysis on another device or Markdown for a concise report. The interval is descriptive and assumes independent approximately normal repeat estimates. At least three distinct resolved runs and a mean interval entirely inside the target band are required for a favourable screen. Files are editable. No chain of custody or hardware calibration is established.

The coarse floating-mean sinusoidal fit uses the first 1,536 samples or fewer and a median-cadence Nyquist ceiling. A local refinement uses the complete trace. A single-tone assumption can fail with harmonics, drift or highly irregular timing. Gaps are inferred from timing and cannot establish where frames were lost. Imported values and claimed labels require independent checks. Raw samples stay in this browser unless you export them. Generated demo data is for software verification.

Use Node 24 to run node acquisition-test.mjs for the camera and repeatability cases. The optional offline package runs locally with Python 3. Research registry requests need the hosted site.

## Optical experiments and shared reviews through v40

- **Track** at /optics/video. Follow the marker in the built-in 120-frame simulation or open a compatible local video. Select a small, isolated target on the first frame. Analysis uses the browser's presented frames and media times, capped at 1,800 samples. Missing positions stay empty. The analysis frame is at most 800 px on the longest edge. A return visit in this tab restores the trace and first image. Reopen a local file for video playback.
- **Calibrate** at /optics/scale. Detect at least four regularly spaced dark marks on a light horizontal reference or click two known ends. Enter horizontal distance per interval in mm. Verify all detected centres visually before applying. The demonstration has 5 mm pitch and eight marks spaced 80 analysis pixels apart. The scale is 0.0625 mm per pixel. The resulting Bench CSV can be opened in Signal audit. Its single-tone fit is appropriate only if the recorded motion is expected to be sinusoidal.
- **Uncertainty** at /optics/uncertainty. Enter standard deviations for independent marker position errors, extra measurement error for each reference mark and the physical pitch. A single perturbed calibration is shared by both endpoints in each of 8,192 trials. The 95% modelled interval depends on independent, zero-mean Gaussian inputs. The method cannot detect camera motion, distortion or marker swaps. Save the estimate to include it in review.
- **Synchronise** at /optics/sync. Choose constant drift plus a sinusoid or import a time_s,position_mm simulation CSV. Positive lag samples later model times. Only the region with full interpolation support for every lag is used. Lag and position offset minimise training RMSE over the first 60% of retained samples. The remaining 40% is compared against zero lag with its own training offset. Tuning on the holdout destroys its independence. Save the comparison before opening review.
- **Review** at /optics/review. Add a note at a frame and download review JSON. Open a file in a new tab to recompute the results from its embedded trace and settings. Recomputed quantities depend on the software version. File provenance is unverified. The camera image and video are excluded. Exports include the full model series if supplied.

Cloud sharing is opt-in on the hosted site. Sign in, save a private copy and enable a review link only for data that can be shared. Every signed-in holder of the link can read, download and comment until revoked. Owners can resolve or reopen questions, revoke or replace access and delete the snapshot. A revision check rejects stale writes. Refresh before retrying. An older downloaded file cannot be revoked. Do not use sensitive or patient data. The local Node adapter is single-user. The offline Python edition supports local file exchange only.

Run node optical-test.mjs, node optical-api-test.mjs, npm run build and node pages-test.mjs. The API test uses an in-memory SQLite database and separate test users. Physical measurements, external authentication and actual camera timestamp accuracy require separate checks.

## Optical motion through v45

Open /optics for a three-interval exercise. The bundled coordinate fixture is a synthetic recording from the built-in detector. It contains two missing target frames, a simulated pause and a displaced reference. The exercise asks what can be inferred from measurements. A genuine physical stop cannot be confirmed from a single flat trace.

- At /optics/video select Camera shake or Fault study. For a local recording, click a target and use the point selector to add up to three stationary references in order. The first must be at least 18 analysis pixels from the target. References must be at least 18 pixels apart. Use a level, coplanar reference and a distinct compact target.
- At /optics/drift compare raw motion, translation using A and a planar similarity transform using A and B. Reference C is a spare check for the two-point method. Translation uses B as a check if present. If a required reference disappears or the check exceeds its threshold, the corrected sample is withheld. Perspective and out-of-plane motion require different methods. Applying new settings starts a new trace ID and requires recalibration. The raw observations are preserved.
- At /optics/stress compare 36 reference spacings and acceptance thresholds against 512 shared design samples, then 512 fresh coordinate samples. Cost is the sum of accepted positions over 2 px from truth plus a configurable cost per rejection, scaled to 100 trials. The solver assumes all markers are visible. It does not evaluate real camera or detector performance.
- At /optics/events inspect intervals, export CSV or open the first frame of a flagged interval in Review. The low-motion test bounds the diagonal of the positions' bounding box, with a minimum duration and three samples. Missing observations and timing breaks split intervals. Event thresholds are saved in the tab and included in new review snapshots.
- At /optics/review download an HTML report for reading or printing and a JSON snapshot for reanalysis. The report is generated locally and includes notes. Check any private details before sharing. Camera compensation uncertainty is outside the plotted displacement interval. The illustrated case and the study JSON use synthetic motion and reference dimensions.

Run node motion-test.mjs, node optical-test.mjs and node optical-api-test.mjs. The stress study is deterministic for a given seed. Synthetic case data is tracked in src/optical-example.json. Pixel centroids may vary slightly with rendering, encoding and decoding.

## Paired displacement study · versions 46–50

1. Open /optics/signals. Switch from the quiet probe to the out-and-back example. The 21 corrected camera samples stay identical in all four scenarios. The synthetic probe has 81 scheduled samples over two thirds of a second. Use the shared-recorder example to discuss why agreement needs independent logging.
2. Open /optics/pair for a separate nine-second recording with three quiet intervals. The example uses probe time = 0.18 + 1.001 × camera time in seconds. The end pulses determine the affine time correction and the two interior pulses check it. Import separate numeric CSV files with header time_s,position_mm or reuse a calibrated optical trace. Match axis signs and origins first. Changing the pair clears its review settings and notes. Export a portable study before replacing the pair.
3. At /optics/sampling, compare sample rates for a single squared sine pulse and a boxcar exposure. The default 18 ms pulse is detected for 109, 202 and 256 out of 256 phase offsets at 30, 60 and 120 Hz. The model assumes a known baseline and no jitter or noise.
4. At /optics/audit, examine the 1–2, 4–5 and 7–8 second windows. Bounds include all sampled extrema and edge gaps. Lack of an accepted interval does not establish motion. Real files start with recorder independence unchecked.
5. At /optics/evidence record a next test. The printable HTML has the plot, interval ranges, net changes, gaps and assumptions. JSON includes the raw recordings, pulse pairs, settings and notes. Restoring recomputes from the samples and checks the saved summary. No signature authenticates the source. Data stays in session storage for this workflow. Review files before sharing.

Run node witness-test.mjs. To run the DOM and canvas integration checks, build first, install the separate test dependencies with npm install --prefix qa/optics, then run node qa/optics/run.mjs from the project root. These checks simulate interactions and file handoffs. Browser layout and physical instrumentation require separate tests.

## Release review · v51

See [the audit and follow-up plan](REVIEW-v51.md). Install the optional QA tools with `npm ci --prefix qa/optics` and run `npm run test:review` from the repository root. Open My lab → Check workspace layouts for browser-specific checks. The two-second Exeter overlay breaks flat spans at sample gaps above 100 ms. The paired audit reports different threshold decisions separately from sensor disagreements.

## Rendering, load and security checks · v52

- Open /layout-check.html and choose **Check all 8 workspaces**. The check runs six viewport sizes in the selected theme, then offers a JSON download. Repeat in the other theme. The tests include bounds, selected controls and telemetry. They cannot establish device-specific input behaviour.
- Run `npm run test:review` after installing the QA dependencies as described above. The controls suite checks document policies and JSON processing. The account, optical project and cache tests use local fixtures. Only the external-script pages enforce a script policy. The legacy instrument shell keeps the broader policy in report-only mode to support inline frames.
- After a build, run `node qa/load-local.mjs` for a synthetic workload in the worker with temporary SQLite. This writes outputs/review/local-load.json. Client counts refer to in-process tasks, not concurrent connections. Each cycle solves a model, creates a synthetic note, checks list and detail views, then deletes that note. No network or production account is used.
