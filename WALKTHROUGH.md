# MicroMotion • Prototype workbench

## Bench comparison

At /compute, choose Compare on bench after a search or import. The link carries model settings and the selected candidate. Opening /bench-study directly uses the 65,536-candidate capsule example.

Choose a sample size and randomisation seed before collecting readings. The default 24 pairs demonstrate the workflow. The sample size for an actual experiment requires a separate precision or power calculation. Match the conditions within each pair, run the indicated design first and record values in the correct A and B columns. Use a fresh setup for independent pairs. Export CSV to resume work with the same design and plan.

For the capsule stroke output, load internal mass displacement relative to the shell, with header time_s,position_mm. Select A or B to use that design’s drive frequency. Check calibration, sample timing and the fit residual before accepting the amplitude. The estimate is the fundamental peak, not peak-to-peak displacement. The actuator must be in steady state for the model to apply.

Choose Try synthetic data to explore an additive B-only measurement offset, then return to your original entries. The comparison between A and B uses an exact McNemar test on discordant pairs. It cannot establish physical validation. To reproduce the separate fixed-design sensitivity check with ten new seeds, run `node capsule-sensitivity.mjs`. Offset rows within a seed use common draws.

## Batch design

Use /compute to search a model in the browser or download its self-contained notebook. The evaluation budgets cover 512, 8,192 and 65,536 candidates with 256, 1,024 and 2,048 draws each. Browser computations stay in a worker. Colab runs are started manually in your own runtime. The Python notebook returns an audit link and a small JSON file. No project credentials are included.

Open /compute?study=capsule to reproduce the reference audit for the JAX CPU run. The target is 0.943219 ± 0.09432 mm of free stroke. The selected configuration changes the spring to 37 N/m, damping ratio to 0.20, drive to 21 Hz and force to 14 mN. This is a model comparison. Neither contact nor wall effects are included.

To regenerate the reference notebook and test both implementations, run `node batch-test.mjs /tmp` followed by `python batch-parity.py /tmp` with JAX and NumPy available. The tests use seed 8388. Floating-point differences can affect ranking and hit counts near a threshold. The UI computes a new local audit, even for imported results.

## Navigation

Start at / for the featured models, /robots for the searchable library, or /tools for the four workspaces. The complete, filterable directory is at /tools/all. In any tool, use the MicroMotion logo to return home.

Open /guides for step-by-step exercises in video tracking, capsule testing and trajectory prediction. Use /research for benchmarks and data sources. /my-lab links to projects, the trial vault and design history. It also offers an optional offline installation for the hosted site. The Python package already contains these files.

## Studio 19 · fault testing

Open /resilience to compare nominal and fault-trained controllers. Replay a freeze, switch the plot to Sensor, and inspect the detector activation. Use the regression filter to see a case where B performs worse. Choose Analyse pairs to transfer 192 virtual trials into /paired. Prepare a blank AB/BA plan or import a completed CSV for a separate bench comparison.

Use Fit mechanics to send the net force and true position from the selected trial to /identify. This is a solver check using simulated data. A real CSV needs time_ms,force_mN,position_mm with a 1 ms time step, a stationary start and known total force. Check the withheld error before using a fit.

Change the test resolution to 5 µm. The motion check can prevent false alarms but can miss real freezes. Expand Reference study for results on ten additional seeds. The controller and protocol never send commands to a physical instrument.

## Studio 18 · automated design

Start at /loop. The default capsule search varies the drive, suspension and mass to target 0.943219 mm of free stroke. It uses a linear oscillator model. Contact, tissue, clinical performance and fabrication constraints need separate tests. Lock any inputs you cannot change. A locked input still has simulated variability. The displayed yield is a model estimate.

### Reproduce the study

1. Open /design-study. Select the capsule stroke row and seed 8388. Three independent searches run in browser workers. Combined, these score 2,269 candidates, including repeat configurations across searches. Each configuration faces 256 perturbations within its input tolerances. The best of each search and the starting point face another 1,024 draws. The final 4,096 paired draws are reserved for evaluating the selected design and baseline. The interval is approximate and conditional on these assumptions.
2. Check the proposed settings, the held-out yield histogram, and the most extreme response. Open 3D assembly to inspect the concept or select Edit design to change it. This drawing does not certify fit.
3. Download the bench sheet for a randomised two-condition comparison. Record one value per row under measurement after checking operating limits and units with the lab. Retain the header, order and original fields. Use decimal points and plain numeric cells. Start with both members of a block. Import on the same design to compare observations with predictions. Include an instrument reset between runs and account for drift. No commands are sent to hardware.
4. For a separate acceptance study, specify the threshold and sample size before collecting measurements. Keep a fresh sample for this step. The simulated yield, a paired pilot experiment and a fixed-sample acceptance study answer different questions.
5. At /servo, compare the controller with the manual settings under load and sensor freeze. The feedback controller uses a fixed shell and a step target. Its actuator replaces the sinusoidal drive used in the stroke study.
6. At /replication, replay all four strokes and reverse their order. Retracing the path is a negative control. Check the difference between the computed displacement and the primary source. This compares two theoretical calculations.

### Offline batch runner

Use Node.js 22 or newer in the source or batch kit. No npm install is needed for this runner. From the extracted folder, run the following commands.

    node batch.mjs all results 2 5
    node batch.mjs design-capsule.json custom 2 3

The first reproduces the reference study. The second accepts a JSON export from Automated design. The last two numbers set the maximum worker count and the number of seeds. Seeds advance by 7,919 from the initial seed. Every run contains a paired CSV, a randomised plan and the search history. Import summary.csv at /design-study. Existing matching jobs resume from run.json. Use a fresh directory after a model revision.

For separate computers append 1/2 or 2/2 to the command to split the jobs into nonoverlapping shards. Import the resulting summaries separately or concatenate them with only the first header. No shared cloud queue or file transfer is required.

## Studio 17 · prototype development

Open /projects to start with a research question. Each template links to tools. Save a trial inside a tool, return to Projects and attach its settings. The project lives in local browser storage. Export JSON for a colleague to import as an independent copy. Bundles include your project notes and annotations. Review them before sharing. Signed-in users can back up a copy to the account vault. The optional Europe PMC watch checks every 15 minutes while the project is visible. Offline sessions use the bundled library.

### A 90-second demonstration

1. Open /compliance and press Play. Move the probe and show a moment of reverse flow. The tube and liquid interact through a one-dimensional wall law. Try Synthetic trace, Fit wall parameters and Apply fit. Compare the held-out errors.
2. Open /tolerances?robot=capsule. Show the target band and the proposed change to drive frequency variation. At the default seed, 2,267 of 4,096 initial draws and 2,703 proposed draws meet the model specification. This free-stroke model excludes contact. The separate /impact rig compares a linear and a progressive stop and reports integration error.
3. Choose Check on bench. A fixed sample plan and Wilson interval give you a way to challenge the simulation with real, independent observations. Load example uses synthetic readings. No calibration or compliance claim follows from the example.

### From measurements to a design

Open /trajectory-fit, choose a published track, then Match drift speed. The eight profiles share a speed target only. Inspect held-out results, then transfer a configuration into /tolerances. Search and audit use different draws. At /builder, try a component preset and Section. The section plane intersects the triangles in the visible scene. SVG preserves the schematic outlines. STL and GLB still export assembled concept meshes.

### Calibration and adaptive tests

At /twin choose a robot, input and output. Use a CSV with header time_s,x,raw or read newline-delimited serial data in a compatible secure desktop browser. No commands are sent to the instrument. Each x must use the displayed input unit. Calibrate with two distinct raw/reference pairs. The model follows the recorded input. Inspect lag before transferring the latest 256 samples to /adaptive. A transfer preserves timing pairs and does not correct lag. Keep physical safety interlocks separate from this educational software.

The adaptive planner uses the nominal model as a prior mean. It recommends an untested input that maximises expected reduction in absolute target error. The built-in demonstration is synthetic. The suggested operating point requires independent verification. Export your x,y observations before leaving.

### Prediction benchmark

At /track-benchmark toggle One track and Entire group. The latter excludes all files carrying the held-out group label. Select a horizon, then open a track to inspect the model’s largest error. Report the per-track mean change as well as the number of wins. Two groups of trajectories do not establish generalisation to another lab.

## Trajectory fit

Open /trajectory-fit and compare drift and scatter at different time scales. Select P2.8_data10.txt and 0.2 s to see a case where holding position beats constant drift. Use Test in arena for an exploratory transfer. The trajectory is planar and the estimated scatter can include systematic turns, camera noise, confinement or background flow. The arena uses the speed magnitude and effective diffusion only. It imposes its own heading controller. Local XY files can be exported as fit summaries, and the raw positions stay in the current tab.

## Swarm navigation

Open /arena. The groups use the same seed. The hollow markers travel directly toward the target and the solid markers follow the flow guide or a learned policy. Drag a barrier at five seconds. Rewind and scrub across that edit. Cut propulsion and watch how the field continues to move agents. The worker recomputes the 20 second trajectory on each change. Save a trial to preserve the event sequence and replay frame.

Choose Training for a coarse-grid Q-learning exercise. Test in arena sends the learned directions to the continuous position model. The grid and arena scores can differ. The Batch experiments page repeats each condition with multiple random seeds and offers individual replays. Batch progress belongs to the current tab, with an optional results snapshot in the vault.

Open /swarm-study to examine 480 simulated controller runs across four layouts, five flow speeds and eight seeds. Compare contact as well as arrival. The three runs for one seed use identical initial positions. The arena and policy models are simplified software prototypes without physical validation.

Run node swarm-benchmark.mjs to regenerate outputs/swarm/results.csv and summary.csv. The public study reads public/swarm-results.csv. Compare it with the generated results after any solver change.

## Robot engineering

1. Open /builder and select the helical swimmer. Isolate a part, explode the assembly, and change helix pitch. Save a design. Meshes are illustrative, assembled, and unchecked for fabrication. Use the unit suffix in STL filenames. GLB uses metres. Design JSON can be imported back into the builder.
2. Select Map. Change drive frequency and field strength together, then pick a point by tapping or using arrow keys. Maximum selects the largest sampled prediction. Export the entire surface or a randomised bench run sheet. Keep fixed settings unchanged, fill y with measurements in the indicated unit and use Open calibration to set up a fit.
3. Optimise the design under specified bounds and assumed input variation. Compare the prediction and required change for two candidates. Search is finite, with no guarantee of a global optimum. Save an interesting result.
4. Use Calibration to test an unknown input against a separate group of observations. The default data are synthetic. Inspect residuals and held-out errors before accepting a fit. Reattach private measurement CSVs after reopening. No automatic hardware control.
5. Compare designs in Design history. Set A to the earlier design and B to the candidate. Bars split the change in predicted output between parameters, averaged over every switch order. Save the comparison or export its two curves. Only designs for the selected robot appear.

Offline installation uses Python 3. Run Start.py from the extracted folder. Saved guest records belong to that browser and origin. Signed-in records are separate.

## Motion forecast

Open /forecast and change the prediction horizon from 40 to 1,000 ms. Compare the average endpoint error across 20 held-out files. Inspect a large error using the Largest ridge error button. The current window, track and unweighted mean errors have different interpretations. Windows overlap, motion is confined and generalisation to another instrument remains unknown. Export one row per forecast origin for independent checks.

## Robot and component library

The home page now opens the Robot library. The full 3D workbench remains available at /workbench. Model illustrations are concepts and fixed in size. Changing a control updates the numerical outputs.

1. Open Helical swimmer, select Helical propeller and pin the baseline. Increase viscosity. Watch the peak move left as the magnetic rotor loses synchronisation sooner. Choose 3D workbench to run the matched helix controls.
2. Open Nano transport. Replay 400 seeded trajectories around the predicted drift. Compare the particle spread with the theoretical ring. Resample to see finite-sample variation, then save a trial to reproduce it.
3. Open Solver comparison. Sweep the capsule shuttle at 5, 10 and 20 kHz solver rates. The error plot compares each engine with a higher-rate numerical reference. The rig isolates one linear mode. It does not predict capsule travel or validate a tissue model.
4. The optional measured CSV uses time in seconds and displacement in millimetres. Samples must be strictly increasing within 0–1 s. Measurements are local to the open page and excluded from saved trials.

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

1. Open **3D workbench**. Check the renderer and FPS. The schematic fallback is available without hardware accelerated graphics. Press F for presentation mode and F again to restore the controls. Ctrl+K or Cmd+K finds instruments, faults, family presets and saved trials.
2. Enable **Compare A and B**, choose friction and move the alternate slider. Both lanes have the same seed. Select the position difference plot. Changes restart the trial. The replay slider pauses and scrubs the 12-second record.
3. Inject **Optical glare** while running. Pause after the marker returns. Choose **Open in Tracker**, then **Track virtual camera**. Tracker recomputes the centroid from rendered pixels, starting with recorded frames and then continuing an unfinished simulation. A freeze can leave a perfectly detectable marker. Repeat with the camera freeze to see the difference.
4. Choose **Save snapshot**. In **Trial vault**, reopen the trial or generate a report. Export the full-rate CSV from the 3D lab before leaving for a high-rate analysis. Use the browser print dialog to save a PDF.
5. In the inspector, enable **Show 10,000 oscillators**. Compare coupling 0 and 4 at the end of a run. R measures phase alignment, with 1 indicating identical phases. This independent mathematical model does not simulate thousands of colliding robots.

## How to describe the work

“I used AI-assisted development to build this learning prototype. I wanted to explore what we can infer from a noisy position trace and how to plan a repeatable test. The next step would be to compare the tracker with manual measurements on a calibrated physical rig under supervision.”

Only claim experience and measurements you can personally explain. The jig is a software concept drawing. The pneumatic sequencer exports hypothetical schedules. The stiffness estimates use generated data. None of these tools has been validated on clinical or laboratory hardware.
