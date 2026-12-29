# Exeter studies

An independent teaching lab using public research questions. University endorsement and bench validation have not been obtained.

Open /research/exeter and choose Guided demo. The Section view needs no GPU. The orbit, exploded and virtual axial camera modes require WebGL2. F hides the site header and Space operates playback when a control is not focused. Settings persist in the browser. Notebook entries contain summaries, not raw sensor records. Export raw files separately.

## Experiments

- Mechanism integrates two coupled masses from rest for 2 seconds. The 500 Hz sample grid is separate from the contact solver's 20 kHz maximum-step schedule. A detected contact span groups consecutive positive bumper samples. Loop length is rounded to samples. Do not use sampled force peaks as precise impact maxima.
- Wall transport evaluates a 2 by 2 factorial design. The interaction contrast is the combined speed minus the separate speeds plus the idle speed. Wall movement is a prescribed travelling axial traction with a 60 mm wavelength. The visual cuffs are schematic.
- Fault lab uses a fixed reference with the wall disabled. A second ideal channel reveals tracking faults. Independent hardware can have shared failure modes.
- Sensing refits a ridge regression from a deterministic synthetic bank. Run node exeter-reference.mjs to regenerate it. The 120 rows cover four domains, with 14 train, 8 in-range and 8 out-of-range cases each. Ground truth is a simulated spring constant. Neither medical inference nor replication of Fang et al. is claimed.
- Engineering kit compares the same driving settings with wall force off in two solvers. The event model has a compliant stop and Coulomb friction. MuJoCo 4.2 uses a soft slide limit and joint friction loss. Use a physical reference for calibration. The video script needs a fixed camera, constant frame rate and a unique high-contrast marker. It assumes translation along image x. Check the audit CSV for omitted frames, and avoid interpolating across major gaps.

## Checks

Run node build.mjs, node pages-test.mjs, node exeter-test.mjs, node progression-test.mjs and node atlas-lab-test.mjs. The latter exercises the MuJoCo WASM module, parameter bounds, matched controls, fault generation, sensing cases and the sweep. Python dependencies for local exports are mujoco, numpy and opencv-python. Files are created exclusively. Move previous results before rerunning.

## References

- https://doi.org/10.1007/s11071-022-07539-8
- https://doi.org/10.1002/admt.71240
- https://doi.org/10.1002/advs.202517936
