# MicroMotion Studio

Private, single-workspace research app for simulation, measurement and testing. Keep the Site owner-only. All authorised visitors share the same database. Add user and project isolation, abuse protection, tested backup procedures and load tests before opening access to other users.

## Run locally

Use Node 24 and npm. Run `npm ci`, `npm run build`, `npm test` and `npm run dev`. The development adapter uses SQLite in data.sqlite and listens on 127.0.0.1 port 3000. Restart after rebuilding. A hosted Worker uses a separate D1 database. The schema is in drizzle. No paid AI, remote compute or GPU service is required.

## Implementation

- model.js computes the force-free, axial helix model used for immediate input feedback and server recomputation. The head drag and magnetic moment are approximations. The 3D body and particle streams are schematic. The frame follows the swimmer. Low frame rates or fast playback can alias rotation.
- worker.js handles persistent records, sweeps, trajectory access, fault simulations and Europe PMC queries. Model outputs are recomputed on save. Metadata, records and analysis are JSON. Saved runs include the response curve. Saved notes can point to other records. Notebook exports supply a JSON backup. Videos stay in the browser. Import XY CSV only if authorised to store its coordinates on the site.
- The 20 source tracks are from S. Sontakke’s CC0 deposits 10.6084/m9.figshare.33424420.v2 and 10.6084/m9.figshare.33389575.v1. The other eight are available in the trajectory explorer. The extension samples differences of three-frame means directly using the exact stationary Gaussian covariance and paired noise draws. The seed is 2808388. The camera drift term is the elapsed time between the two means times the drift rate. See instruments/Findings.md for the earlier full-sequence study.
- The specialty modules in instruments run as isolated documents loaded on demand. Their browser controls are session state. A snapshot preserves reported results and settings. Only the navigation tool supports restoring an embedded snapshot. Browser measurements and study results have different units and error models.
- The worker packs assets into a single ES module with esbuild. The project uses Three.js, Inter and Lucide. Their licences are in public. Other attributions are included with the corresponding instruments.
