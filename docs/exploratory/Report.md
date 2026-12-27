# Did the robot stop, or did the tracker freeze?

**Exploratory computational study**
AI-assisted software study. The observations come from published artificial swimmer tracks. The faults and second-camera readings are synthetic. No device, lab or patient validation is implied.

## Decision

A flat primary position trace alone cannot distinguish the two cases constructed here. A second view can help, provided it continues recording independently. For an initial bench test, compare a short and a longer observation window and report false alarms as well as detected freezes. The tolerable delay must come from the team.

## Experiment

The first four numbered files from each of Smita Sontakke’s CC0 [P2.8](https://doi.org/10.6084/m9.figshare.33424420.v2) and [P5](https://doi.org/10.6084/m9.figshare.33389575.v1) deposits contain 4,142 time-stamped 2D positions at 25 frames per second. We convert pixels at 0.2802 µm per pixel. Each file contributes complete non-overlapping 25-frame blocks. We retain 161 blocks, leaving 117 trailing samples outside the analysis.

For each block the primary channel always reports its starting position. A simulated reference sees either a stationary target or the measured track, translated to start at zero. Each pair shares one draw of independent, zero-mean Gaussian noise in each coordinate at each time point. We use 32 draws per block and reuse the same draws across settings for paired comparisons. The 5,152 pairs are model cases from eight tracks. They are not 5,152 independent experiments.

We flag a freeze if the distance between the mean of the first k and last k reference positions exceeds a threshold. Under an ideal stop with per-axis noise σ, the difference of the two means has per-axis variance 2σ²/k. The corresponding radial distance exceeds σ√(−4 ln(0.05)/k) with probability 0.05. The 5% target is a teaching choice. Actual noise must be measured. The primary-only baseline can achieve only 50% balanced accuracy in this constructed test because the inputs are identical for each pair.

## Results

With σ = 2 µm per axis and three-frame averages, the threshold is 4.00 µm. Windows span 7, 13 and 25 samples including both endpoints.

| Window | Detected freezes | Missed | False alerts on true stops |
|---|---:|---:|---:|
| 0.24 s | 2,086 / 5,152 (40.5%) | 3,066 | 287 (5.6%) |
| 0.48 s | 4,956 / 5,152 (96.2%) | 196 | 241 (4.7%) |
| 0.96 s | 5,148 / 5,152 (99.9%) | 4 | 288 (5.6%) |

Waiting another 0.24 s improved detection by 55.7 percentage points here. Going from 0.48 to 0.96 s took another 0.48 s for a further 3.7 points. At 0.48 s, one-frame endpoints detected 79.9% versus 96.2% for three-frame averages. The latter rate ranged from 91.2% to 99.8% across source files. These conditions were explored after inspecting results. They were not preregistered.

## Why the rule can fail

If a moving object returns to its starting position, the endpoint rule can miss the movement. Slow motion, pixel quantisation, occlusion, reference drift and shared frame buffers pose additional risks. The source coordinates themselves contain tracking error. A second independent acquisition stream was assumed, not measured. The observed false alert fraction is close to the design target partly because the generator follows the same Gaussian assumptions as the detector.

## Next prototype test

Keep the raw video intact and generate a frozen copy by holding a frame while the original continues. Include genuine stationary intervals. Compare time stamps before interpreting a flat trace. Use a separate sensor or independent camera if the goal is to detect camera hardware failures. Estimate stationary noise on calibration recordings and fix the threshold before evaluating fresh runs. Randomise stop and movement order, report invalid frames separately and ask whether a longer delay is acceptable. Do not transfer the micrometre threshold to the phone exercise.

## Reproduce

From the repository root run `python docs/exploratory/study.py` using Python 3 and NumPy. Inputs are embedded in `instruments/Data.html`. The seed is 8388. summary.csv covers all 24 settings. pairs.csv gives the paired decisions for 0.48 s, 2 µm and three frames. study.json contains each block and the first noise draw for replay. Calculations use both axes. The plots show distance from the starting point for illustration.
