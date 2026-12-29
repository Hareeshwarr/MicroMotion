# MicroMotion • v66

## A three-minute tour

1. Open /robots/explorer?robot=capsule. Explode the assembly, isolate the impact shuttle and inspect the predicted response. The anatomy is a concept drawing. Use the model's own units and assumptions.
2. At /research/exeter/transit compare four simulations with drive and wall motion on and off. Replay each, change one input and repeat. The follow-up varies inputs across 12 scenarios, running four cases each. It probes sensitivity within this model. Suggestions follow explicit rules. Neither the effect nor its sign is an experimental finding.
3. At /study?example=1 flag B02-R01. Three contrasts become two. The average changes because the block lost a required observation. Restore the row. This practice record is synthetic and does not change saved studies.

## From plan to observations

Open /tools/Design, choose a family, check the coded levels, primary outcome and protocol. Freeze the plan. Download the CSV before selecting Add to study. Return to /study in this browser to select a saved plan, reopen it, or record observations. Save snapshot in the planner is a separate notebook action.

Use only a locally approved setup for actual testing. Preserve originals, calibration, timing and setup metadata separately. Complete one primary outcome column per trial in the exported CSV. Use decimal points for net_displacement_mm or nonnegative stall_time_s. Use yes or no for target_reached_yes_no. Leave missing values blank. Leave quality_flag blank or use OK or Pass for accepted readings. Other flags exclude a row. Preserve the exported header, plan ID, seed, family, primary, run ID, block, order, D and W. CSVs may be reordered. Duplicate IDs, unknown runs, malformed numbers and changed conditions are rejected. Maximum file size is 2 MB.

Select Import CSV in the matching study. Review every exclusion. The contrast is (D2 W1 − D2 Still) − (D1 W1 − D1 Still) per block, using only four usable readings. Other conditions are retained for inspection. A binary outcome uses 100 for yes and 0 for no. The mean is then in percentage points. SD is the sample standard deviation across complete contrasts. Missingness can bias this descriptive result. No significance or power is implied.

Plans, notes and the last independent capsule comparison use local browser storage. The latest comparison replaces its predecessor. Imported outcomes and practice examples last only for the current view. Export JSON or Markdown before changing plans, reloading or leaving. Exports contain run values, status, the chosen plan, notes, block summaries and any applicable independent simulation. They do not archive raw files. Keep the original CSV. Exported studies cannot be restored from report JSON in this release.

## Checks and release history

Run npm ci and npm ci --prefix qa/optics with Node 24. Run node build.mjs and node qa/review.mjs. Logs go to outputs/review. Use /layout-check.html?suite=all&theme=dark and repeat with theme=light. Use /instrument-check.html?run=all to test fresh-frame settings recovery. Browser sizing checks omit physical input, calibration and device-specific performance.

- 57–58 • Navigation, task search, favourites and a study-led home.
- 59 • Twelve interactive robot assemblies and a CPU rendering fallback.
- 60–61 • Nine-family planner, frozen study records and browser-local notes.
- 62–63 • Matched wall comparison, replay and sensitivity checks.
- 64 • Study resumption and six viewport sizes across twelve workspaces.
- 65 • CSV round trip, blocked analysis, practice exclusions and integration tests.

The offline distribution includes a Python 3 launcher. See START-HERE.txt in that package. The hosted site supports live queries and account features.
- 66 • Practice mode now puts the chart and flag control first on mobile. Check the arithmetic shows the four readings or identifies the missing trial for every block. Flagging B02-R01 changes the synthetic mean from 1.23 to 0.56 mm. It removes the highest contrast, so report the exclusion and its reason. Never omit a trial solely because its outcome is inconvenient.
