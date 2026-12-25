# Did the object stop, or did the tracker freeze?

A flat primary log alone cannot answer the question. This study tests whether movement in a reference channel can flag a possible freeze for manual review. It assumes the flat interval is already known. Detecting its onset in a continuous stream is an open problem here.

**Interview takeaway** — Under one plausible but unmeasured error model, a rule designed for 5% false alerts actually flagged nearly a quarter of stationary cases. Recalibrating reduced false alerts and missed more freezes. A useful lab decision depends on the costs of both errors and how long the observer can wait.

## Results over 0.48 seconds

Each row averages percentages across 20 files, giving every file equal weight. Every scenario uses the same motion blocks and random draws. A detection means the reference exceeded the threshold in a simulated primary freeze. A false alert means it exceeded the threshold during a simulated stop.

| Simulated reference | Rule | Threshold, µm | Freezes detected | False alerts on stops |
|---|---|---:|---:|---:|
| Independent errors | Original | 4.00 | 92.1% | 5.0% |
| Persistent errors | Original | 4.00 | 91.5% | 24.7% |
| Persistent errors | Calibrated | 5.87 | 81.2% | 5.4% |
| Persistent errors | Peak | 6.28 | 79.4% | 5.3% |
| Persistent errors plus drift | Calibrated | 5.87 | 87.6% | 30.2% |
| Both logs freeze | Original | 4.00 | 0.0% | 0.0% |

In the persistent-error case, calibration decreased false alerts by **19.3 percentage points** (95% paired file bootstrap interval for the decrease, 18.5–20.1) and decreased detection by **10.3 points** (7.8–12.8). The intervals describe resampling these 20 files 2,000 times. Files could share conditions, equipment or specimens. These intervals exclude uncertainty in the noise model and the calibration sample.

With matching calibration, waiting from 0.48 to 0.96 seconds raised detection to 94.4% with 4.9% false alerts. Under the drift challenge the longer window gave 88.7% false alerts. Waiting longer can make camera drift look like movement. Both logs freezing together produces no independent evidence. Zero alerts then have no reassuring interpretation.

## What was measured?

Smita Sontakke published the two CC0 Figshare deposits [P2.8](https://doi.org/10.6084/m9.figshare.33424420.v2) and [P5](https://doi.org/10.6084/m9.figshare.33389575.v1). The published X and Y coordinates of confined microswimmers supply the motion. They may already contain tracking errors. Artificial camera errors are added on top. There are no real fault labels, clinical outcomes or Exeter prototype measurements here.

- The earlier **Study** module used files 1–4 per deposit. Its 96.2% figure belongs to a separate calculation and weighting. **Challenge** holds those eight files out of its analysis and uses the remaining 20 from the same deposits. This tests transfer to more trajectories within two sources.
- The included Protocol.md records the local plan made before inspecting additional outcomes. No public preregistration. Source files are checked against the published MD5 values. Both deposits specify 25 frames per second and 0.2802 µm per pixel.
- Of 10,800 samples, 10,500 form 420 non-overlapping blocks of 25 frames. No complete block failed the timestamp and finite-value checks. The other 300 samples were incomplete tails. A window uses the first 7, 13 or 25 frames in each block.
- For each block there are 32 pairs of simulated sequences. Both primary logs stay flat. The stationary reference gets additive noise. The moving reference gets the same noise plus the recorded displacement from the block origin. All moving-source cases count as positives, even those with little net displacement. The 13,440 pairs per condition reuse recordings. The raw counts in results.csv weight longer files more than the reported file averages.
- Errors on each axis have marginal standard deviation 2 µm and either zero or 0.8 lag-one correlation, using stationary Gaussian AR(1) errors with independent axes. Drift adds 10 µm/s on X. These values are assumed. The drift case deliberately reuses the calibration without drift.
- The original rule checks distance between the first and last three-frame means. Calibration uses the empirical 95th percentile on 10,000 separate stationary simulations. Peak uses the greatest distance of a rolling three-frame mean from the initial mean, with its own calibration. Strictly exceeding the threshold triggers review. Seed 2808388.

## An independent calculation

Let w average the last three frames and subtract the average of the first three. For either axis the change has variance v = wᵀΣw, where covariance Σᵢⱼ = 4ρ^|i−j| in µm². With independent Gaussian axes and no drift the probability of crossing threshold c at rest is exp(−c²/(2v)). This follows from the Rayleigh distribution of the 2D distance. Independent frame errors give v = 8/3 and a 5% threshold of 3.997 µm.

At ρ = 0.8 and 13 frames this gives **24.99%** for the original rule, close to the simulated **24.71%**. The exact threshold for 5% becomes 5.875 µm versus 5.873 µm from finite simulation. Across 12 stationary comparisons the largest absolute difference between analytical and simulated rates is 0.50 percentage points. This cross-check applies to the two endpoint rules with zero drift. It cannot establish the real noise distribution.

## Two ways to demonstrate the work

**One minute on screen.** Use slide 3 in Interview/Panel.html. Press 1, 2 and 3. The first pair from P2.8 file 5 has a larger measured endpoint change when stationary (3.84 µm) than when moving (2.93 µm). The same random error partly cancels the actual movement in this example. Both fall below 4.00 µm. The graph plots radial distances from the motion origin. The decision uses the distance between two averaged X,Y positions. Press 4 for the missing-data example, which is outside the aggregate study.

**A practical measurement.** Fix a camera above a ruler and a bright card marker in the same plane. Film two separate stationary clips of 20 seconds each, then a known 50 mm move. Use identical settings in Tracker, with 10 samples per second. Click two ruler marks and the marker, enter the known ruler distance and run tracking. Export each stationary Audit CSV separately. On the moving trial, inspect net travel and flags and choose Test a freeze. Under Calibrate with stationary video, load the two stationary audits in order.

At six samples per window, the first clip sets the nearest-rank 95th percentile of the absolute change along the ruler over 0.5 seconds. The second estimates false alerts. Inspect the accepted counts and press Use threshold. The app requires 20 complete calibration windows, rejects flagged windows and checks sample spacing. It cannot verify the camera pose, scale, actual frame timing or whether a marker really was stationary. A flat zero-noise result may indicate quantisation. Keep the recordings and repeat the move three times. Record errors in Practice-log.csv. This one-axis exercise uses millimetres and a frozen copy of a trace. It cannot establish independence of two sensors. Transfer only the workflow to a bench, with supervision.

## Reproduce offline

From the extracted top folder, with Python 3 and NumPy installed, run the following commands. All raw inputs are included. The optional fetch.py checks the cache and uses curl for missing source files.

```sh
python Validation/evaluate.py
python Validation/check.py
python Validation/build.py
python pack.py
```

inventory.csv lists inputs, results.csv contains all 36 settings, per-track.csv contains 720 rows, paired.csv contains matched contrasts and analytic.csv has the independent checks. To recreate the slides and rerun UI tests, use Python Playwright and Chromium. The scripts default to /usr/bin/chromium on Linux. The finished HTML and PDF require no Python installation.

```sh
python Validation/talk.py
python Validation/test.py
python Validation/video_test.py
python Validation/practice_test.py
```

The AI assistant wrote and ran these checks. The generated WebM fixture yielded 90.00 mm for an intended 90 mm. Synthetic calibration files with a known threshold and three exceedances in 20 windows exercised the importer. These checks establish software behaviour on generated inputs only.
