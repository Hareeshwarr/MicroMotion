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
