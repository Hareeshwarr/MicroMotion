# MicroMotion v25 verification and bench kit

[Validation lab](https://micromotion-lab-studio.hareeshwarr.chatgpt.site/validation)

## What was checked

The public release serves the design search, Colab replay, free-decay calibration, contact simulator, signal quality, bench trials, swimmer and study record views. The renders directory contains browser captures with simulated inputs. The interface tests use an emulated DOM and mocked serial streams. The numerical tests exercise the scientific code. These results do not establish sensor accuracy or capsule performance.

## First check the software

Open [Signal quality](https://micromotion-lab-studio.hareeshwarr.chatgpt.site/validation/signal), set the fit frequency to 21 Hz and import the synthetic clean CSV. Select Use recording. The expected peak is 0.9350 mm. Repeat with the synthetic distorted CSV. The fundamental amplitude is similar, but the second harmonic should trigger withholding. Expected fit summaries are included. Never use these example recordings in an experimental trial.

## Check the equipment

1. Use a lab-approved displacement sensor, a calibrated length reference and an existing approved test setup. Check the zero and scale against the reference across the intended measurement range. Record the reference uncertainty, sensor ID, calibration date, fixture ID, sample rate and instrument resolution in the run log.
2. Record the moving mass displacement relative to the capsule shell. External capsule position, camera pixel coordinates and acceleration require separate processing. Use monotonic time in seconds and calibrated position in millimetres. Record actual drive frequency from the instrument.
3. Open Signal quality. Choose a CSV file or the read-only Web Serial input on a supported desktop browser. The serial stream requires 115200 baud, newline-delimited rows and a first line of `time_s,position_mm` after connection. For each recording capture at least 48 rows and six cycles, with no gap longer than a quarter cycle. Aim for at least ten samples per cycle with appropriate anti-alias filtering. The serial limits are 30 seconds, 2 MB and 50,000 samples.
4. Inspect the raw trace, fit residuals and two half-amplitudes. Check the fit against an independent measurement with predeclared tolerances. Keep flagged recordings and document the cause. A passed quality screen alone does not validate the model.
5. For the reference study, follow the block order in planned-blocks.csv. A, B and C use 22, 21 and 19 Hz respectively. The other design parameters must also match. Record peak amplitude by design. Use FAIL for a verified failure and NA for a measurement that cannot be interpreted. Keep one row per matched block and preserve the five initial columns.
6. Select 12 blocks and seed 8388 in [Bench trials](https://micromotion-lab-studio.hareeshwarr.chatgpt.site/validation/trials). Import the completed sheet. Save the JSON record and the original CSV files separately before closing the tab. Use independent blocks and document uncertainty. The template illustrates randomisation and does not set a statistically justified sample size.

## Reproduce the software tests

From the source archive with Node 24 and npm, run `npm ci`, `npm run build`, `npm test` and `node validation-device-test.mjs`. Additional test commands are listed in package.json. The read-only device interface never issues actuator commands.
