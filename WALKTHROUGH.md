# MicroMotion • Prototype workbench

## A 90-second bench demonstration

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
