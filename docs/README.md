# MicroMotion documentation

## Start here

- [Workspace, Research hub and Robot studio](../RELEASE-v69.md) includes an Exeter study and the browser testing guide.

- [Project sync and account setup](../RELEASE-v68.md) covers the [Vercel pilot](https://micromotion-lab-preview.vercel.app/sync), local transfers and cloud storage limits.
- [Deployment guide](../MIGRATION.md) covers the portable build and rollback.
- [Exeter lab tour](../RELEASE-v66.md) includes the study workflow and CSV format.

- [Run the lab locally](../README.md#run-locally) with Node.js 24, or [open the hosted lab](https://micromotion-lab-studio.hareeshwarr.chatgpt.site/validation).
- [Walkthrough](../WALKTHROUGH.md) covers the robot library, component tests, trajectory fitting, swarm control, experiment planning and fault injection.
- [Design notes](../DESIGN.md) explain the visual system and references.
- [Verification and bench kit](verification/README.md) includes a setup checklist, synthetic controls, a three-design plan and a recording log.
- [Browser captures](verification/renders/) show each validation instrument at 390 and 1440 pixels wide.

## Capsule experiments

| Question | Method | Reproduction files |
|---|---|---|
| How sensitive is free stroke to build variation? | Compare A and B on the same random draws. Use the same target for both. | [Colab notebook](capsule/MicroMotion-Capsule.ipynb) · [CPU reference](capsule/micromotion-capsule-result.json) |
| Does a larger search budget improve holdout performance? | Vary proposal count and training samples together across ten seeds. | [Study chart](capsule/Search-study.html) · [Data](capsule/Search-budgets.csv) · [Replication script](capsule/repeat-search.py) |
| Can an offset reverse the simulated ranking? | Apply a known displacement offset to synthetic B readings. | [Report](capsule/Capsule-synthetic-report.md) · [Sensitivity sweep](capsule/Capsule-sensitivity.csv) |
| How should I test the three reference designs? | Balance all six possible orders within groups of six blocks. | [Blank plan](verification/bench/planned-blocks.csv) · [Recording log](verification/bench/run-log.csv) |

The [two-design study](capsule/START-HERE.txt) uses the paired CSV format at `/bench-study`. The three-design sheet uses the separate format at `/validation/trials`. Keep synthetic practice rows separate from measurements.

## Tracker fault studies

The [exploratory study](exploratory/Report.md) uses the first four files from each of Smita Sontakke’s CC0 deposits [P2.8](https://doi.org/10.6084/m9.figshare.33424420.v2) and [P5](https://doi.org/10.6084/m9.figshare.33389575.v1). The [holdout protocol](../instruments/Protocol.md) reserves the remaining 20 tracks. Both studies simulate reference-sensor errors and freezes. Only the swimmer trajectories are experimental.

Install Python 3 and NumPy, then run these commands from the repository root.

```sh
python docs/exploratory/study.py
python docs/holdout/evaluate.py
python docs/holdout/check.py
```

The holdout scripts verify checksums, recreate 36 settings and 720 per-track rows, then check the error model analytically. See [findings](../instruments/Findings.md), [file inventory](holdout/inventory.csv), [results](holdout/results.csv), [contrasts](holdout/paired.csv) and [analytic checks](holdout/analytic.csv). The [cached inputs](holdout/sources/) allow offline reproduction.

## Scope and attribution

This is an AI-assisted educational engineering project. The experiments demonstrate software behaviour, model assumptions and data handling. The simulations do not establish clinical performance or physical hardware accuracy. The site contains no patient data in its supplied examples.

The public directory includes notices for [Inter](../public/inter.txt), [Geist](../public/geist.txt), [Lucide](../public/lucide.txt), [Three.js](../public/three.txt), [Rapier](../public/rapier.txt) and [MuJoCo](../public/mujoco.txt).
