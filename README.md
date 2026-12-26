# MicroMotion Studio

Research app for simulation, measurement and testing. Hosted visitor identity comes from Sites. Guest records use IndexedDB on one browser profile. Signed-in records use the per-site identity and database. Guest records are separate and do not transfer when signing in. For local development the loopback adapter uses a single local user. Keep it private to your machine. Do not expose that adapter directly on a network. Add load tests and usage monitoring before a large rollout.

## Run locally

Use Node 24 and npm. Run `npm ci`, `npm run build`, `npm test` and `npm run dev`. The development adapter uses SQLite in data.sqlite and listens on 127.0.0.1 port 3000. Restart after rebuilding. A hosted Worker uses a separate D1 database. The schema is in drizzle. No paid AI, remote compute or GPU service is required.

## Implementation

- model.js computes the force-free, axial helix model used for immediate input feedback and server recomputation. The head drag and magnetic moment are approximations. The 3D body and particle streams are schematic. The frame follows the swimmer. Low frame rates or fast playback can alias rotation.
- worker.js handles persistent records, sweeps, trajectory access, fault simulations and Europe PMC queries. Model outputs are recomputed on save. Metadata, records and analysis are JSON. Signed-in records belong to the corresponding hosted user. Saved runs include the response curve. Saved notes can point to other records. Notebook exports supply a JSON backup. Videos stay in the browser. Import XY CSV only if authorised to store its coordinates on the site.
- The 20 source tracks are from S. Sontakke’s CC0 deposits 10.6084/m9.figshare.33424420.v2 and 10.6084/m9.figshare.33389575.v1. The other eight are available in the trajectory explorer. The extension samples differences of three-frame means directly using the exact stationary Gaussian covariance and paired noise draws. The seed is 2808388. The camera drift term is the elapsed time between the two means times the drift rate. See instruments/Findings.md for the earlier full-sequence study.
- The specialty modules in instruments run as isolated documents loaded on demand. Their browser controls are session state. A snapshot preserves reported results and settings. Only the navigation tool supports restoring an embedded snapshot. Browser measurements and study results have different units and error models.
- The worker packs assets into a single ES module with esbuild. The project uses Three.js, Inter and Lucide. Their licences are in public. Other attributions are included with the corresponding instruments.

## Robust design search

Visit /design to search integer field strengths and frequencies under uncertain viscosity, flow and applied field strength. With the default controls there are 253,440 geometry, drive and nominal field settings within the axial length cap. The search uses the monotonic step-out relation to count all synchronous settings that meet the speed target under the model's least favourable conditions. It checks a reserve below the worst-case step-out frequency. Results are model predictions. Hydrodynamic interactions near walls, device tolerances, heating, transient dynamics and fabrication feasibility are outside the model.

A reproducible exploration starts at 18 Hz and 6 mT. Save the baseline run, open Design search, inspect the candidate and choose Save as run. Compare the two in Compare. Increase the uncertainty and observe which settings no longer meet the target. To discuss with a panel, separate model predictions from physical observations and describe what you would measure to test the design.
