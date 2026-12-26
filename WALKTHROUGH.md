# MicroMotion • Prototype workbench

## Guided studio tour

Open the homepage and press F, or choose **90-second tour**. Use the arrow keys to move between stops. Escape exits. The timings are suggestions and the tour waits for you.

1. **0–25 seconds** · In Bench Logger, record a few seconds of simulated signals, add an event, then choose **Send to Bench Overlay**. The difference between measured and simulated position is shown alongside the time lag. Figshare inputs demonstrate the analysis with microswimmer data from another system.
2. **25–45 seconds** · In Sequencer, move peak pressure above the cap. Point out the warning and bounded export. This software limit cannot protect a physical device.
3. **45–70 seconds** · In Bifurcation map, read an operating point and compare it with a neighbour. The 111-point reference is ready offline. Start a fresh computation only if time permits.
4. **70–90 seconds** · In Cutaway, press Play and freeze the camera. The model keeps moving. Compare the reported camera position with the model and switch to glare. On systems without WebGL 2 a labelled 2D section uses the same replay.

For an ML question, switch to Stiffness. The clean synthetic test gives R² of 0.9975. Changing the impact model alone gives about −15.84 on the same surface. The test-set mean is a better predictor in that second case. Toggling friction also changes the impact model relative to the clean reference. Compare with the cross-plant row to discuss the added change.

**Storage** · Save a snapshot in Experiment studio and reopen it from Trial vault. Share settings creates a link to compatible controls. Share links exclude personal notes and raw measurements. Export a full record as JSON or export residuals directly from the overlay. A serial port or video always needs a new connection or selection.

## Alternative bench demonstration

**0–15 seconds**  Open Video tracker. Select **Track marker** on the built-in practice clip. The example uses a ruler and a coloured marker, with no camera permission required.

**15–40 seconds**  Explain the ground truth. The marker moves 80 mm in five seconds. Two samples disappear. Show the accepted count and audit table. The audit keeps the missing samples while the Bench export excludes them. A bright reflection, a moving camera or an incorrect ruler calibration could all change a real result.

**40–60 seconds**  Choose **Test a freeze**. Compare a sensor that repeats the same position with an actual stop. An unchanged position alone cannot distinguish them. Check the original video, timestamps or an independent second sensor before changing the prototype.

**60–90 seconds**  Open **Experiment planner**. Show the drive and wall conditions, independent repeats, randomised order and seed. Freeze the plan before exporting it. Explain which variables you would hold fixed and what would trigger an excluded run. Ask which measurement the lab currently finds hardest to reproduce.

## Optional extension

1. Open **3D lab**. Check the renderer and FPS. The schematic fallback is available without hardware accelerated graphics. Press F for presentation mode and F again to restore the controls. Ctrl+K or Cmd+K finds instruments, faults, family presets and saved trials.
2. Enable **Compare A and B**, choose friction and move the alternate slider. Both lanes have the same seed. Select the position difference plot. Changes restart the trial. The replay slider pauses and scrubs the 12-second record.
3. Inject **Optical glare** while running. Pause after the marker returns. Choose **Open in Tracker**, then **Track virtual camera**. Tracker recomputes the centroid from rendered pixels, starting with recorded frames and then continuing an unfinished simulation. A freeze can leave a perfectly detectable marker. Repeat with the camera freeze to see the difference.
4. Choose **Save snapshot**. In **Trial vault**, reopen the trial or generate a report. Export the full-rate CSV from the 3D lab before leaving for a high-rate analysis. Use the browser print dialog to save a PDF.
5. In the inspector, enable **Show 10,000 oscillators**. Compare coupling 0 and 4 at the end of a run. R measures phase alignment, with 1 indicating identical phases. This independent mathematical model does not simulate thousands of colliding robots.

## How to describe the work

“I used AI-assisted development to build this learning prototype. I wanted to explore what we can infer from a noisy position trace and how to plan a repeatable test. The next step would be to compare the tracker with manual measurements on a calibrated physical rig under supervision.”

Only claim experience and measurements you can personally explain. The jig is a software concept drawing. The pneumatic sequencer exports hypothetical schedules. The stiffness estimates use generated data. None of these tools has been validated on clinical or laboratory hardware.
