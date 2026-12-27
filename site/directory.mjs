export const labs=[
 ['design','Design','Build robots and tune components.',[
 ['builder','Robot builder','Assemble a model and inspect individual parts.'],
 ['compute','Batch design','Compare thousands of candidates in the browser or Google Colab.'],
 ['components','Component tests','Compare actuators, sensors and materials.'],
 ['loop','Automated design','Search for a configuration that meets a target under variation.'],
 ['map','Response map','Explore interactions between two design variables.'],
 ['optimize','Inverse design','Work back from a target to a candidate design.'],
 ['tolerances','Tolerance analysis','Estimate the fraction of builds within specification.'],
 ['match','Speed matching','Select a design for a requested speed.'],
 ['design','Design search','Search helical swimmer geometries.'],
 ['tools/Jig','Calibration jig','Preview a parametric drawing and print a scale guide.']]],
 ['simulation','Simulation','Explore motion, contact and control.',[
 ['workbench','3D workbench','Replay robot motion and inspect a cutaway.'],
 ['impact','Capsule contact','Inspect transitions between sticking, sliding and impact.'],
 ['compliance','Compliant channel','Explore how the wall responds to contact.'],
 ['simulator','Helical swimmer','Vary field strength and find magnetic step-out.'],
 ['sweep','Parameter sweep','Map speed across drive frequencies and field strengths.'],
 ['transport','Nano transport','Compare drift with diffusion.'],
 ['servo','Shuttle control','Test closed-loop tracking.'],
 ['arena','Swarm arena','Compare controllers in a shared scene.'],
 ['policy','Policy training','Train and evaluate a swarm policy.'],
 ['campaigns','Batch experiments','Queue repeated controller comparisons.'],
 ['tools/Live','Flow navigation','Move obstacles and recalculate flow paths.'],
 ['tools/Capsule','Capsule dynamics','Inspect friction and internal vibration.'],
 ['tools/Swarm','Swarm control','Explore delay and control gain.'],
 ['tools/Nano','Nanoscale transport','Examine thermal spread over time.']]],
 ['testing','Bench testing','Plan trials and capture signals.',[
 ['validation','Validation lab','Check capsule designs, calibrate signals and run matched trials.'],
 ['bench-study','Bench comparison','Test two batch designs in randomised pairs and import measurements.'],
 ['tools/Tracker','Video tracker','Calibrate a marker and measure travel from video.'],
 ['tools/Logger','Bench logger','Capture sensor data or replay a test signal.'],
 ['tools/Design','Experiment planner','Generate a randomised run sheet.'],
 ['tools/Actuator','Pneumatic sequencer','Set phase and pressure for eight simulated chambers.'],
 ['tools/Runbook','Prototype runbook','Log calibration and troubleshoot a setup.'],
 ['tools/Workbench','Experiment studio','Overlay bench traces and simulated signals.'],
 ['tools/Challenge','Fault injection','Replay a sensor failure on a recorded track.'],
 ['adaptive','Adaptive experiments','Choose a follow-up measurement.'],
 ['twin','Sensor twin','Compare a model with sensor readings.'],
 ['acceptance','Bench verification','Check trial data against acceptance limits.'],
 ['validate','Calibration','Fit model parameters to measurements.']]],
 ['analysis','Analysis','Compare results and quantify error.',[
 ['tools/Bench','Data bench','Inspect repeated trials for outliers and flat spans.'],
 ['resilience','Fault testing','Compare fault detectors on unseen trials.'],
 ['identify','System identification','Estimate dynamics from response data.'],
 ['paired','Paired trials','Compare controllers under matched conditions.'],
 ['tools/Stiffness','Stiffness lab','Test estimators with synthetic vibration data.'],
 ['trajectory-fit','Trajectory fit','Estimate motion parameters from tracks.'],
 ['forecast','Motion forecast','Predict the next positions in a trajectory.'],
 ['motion','Motion lab','Inspect tracking errors and stationary observations.'],
 ['compare','Compare experiments','Review saved results side by side.'],
 ['physics','Solver comparison','Check agreement between physics solvers.']]]
]
export const research=[
 ['Reproduction & benchmarks',[
 ['compute?study=capsule','Capsule batch study','Recheck the design selected from 65,536 simulated assemblies.'],
 ['replication','Three-sphere swimmer','Revisit the displacement reported by Najafi and Golestanian.'],
 ['track-benchmark','Forecast benchmark','Test prediction error on held-out microswimmer trajectories.'],
 ['design-study','Design benchmark','Audit automated design across targets and seeds.'],
 ['swarm-study','Swarm study','Compare control strategies over repeated runs.'],
 ['tools/Study','Stopped or frozen?','Examine how a measurement failure can mimic a stationary robot.'],
 ['tools/Archive','Navigation archive','Review the original fixed-channel study.']]],
 ['Data & publications',[
 ['datasets','Datasets','Inspect motion data and saved uploads.'],
 ['tools/Data','Trajectory explorer','Replay eight CC0 tracks from Smita Sontakke.'],
 ['papers','Literature search','Find and save relevant papers.'],
 ['tools/Feed','Literature monitor','Refresh topic feeds from Europe PMC.'],
 ['tools/Research','Research guide','Browse laboratories, publications and open tools.'],
 ['tools/Atlas','Robot atlas','Compare nine actuation families.']]]
]
export const personal=[
 ['projects','Research projects','Organise work and share project files.'],
 ['notebook','Trial vault','Reopen saved settings and export reports.'],
 ['experiments','Experiments','Review runs and select results to compare.'],
 ['revisions','Design history','Revisit earlier robot configurations.']]
export const guides=[
 ['track','Measure travel from video','Bench testing','Use the practice recording to distinguish a tracking fault from a stop.',[
 ['Open the practice run','Start with the built-in recording. Select Track marker. Keep the calibration fixed so every frame uses the same distance scale.','tools/Tracker','Video tracker'],
 ['Inspect the rejected frames','Look for 26 samples, with 24 accepted and two flagged. Check the first and last valid positions. The net travel should be 80 mm. A missed detection is an unknown position, even if the previous position is still visible.','tools/Tracker','Practice run'],
 ['Check for false stops','Choose Test a freeze in the tracker to carry the trace into Fault injection. Move the freeze window into a moving portion of the track. Compare the detectors before and during the freeze. A flat trace alone cannot tell you whether the robot stopped.','tools/Challenge','Fault injection'],
 ['Record the decision','Return to the tracker and choose Send to Bench. Review flagged intervals before exporting. Record the scale, frame rate and exclusions with the trial so another person can reproduce your measurement.','tools/Bench','Data bench']]],
 ['capsule','Test a capsule design','Design','Follow one actuator setting from the assembly to a tolerance study.',[
 ['Choose a response','Open the capsule and inspect the actuator. Note which output is selected, its units and its baseline value. A free stroke describes internal motion. It does not establish how far the entire capsule travels.','robots/capsule','Capsule model'],
 ['Vary one input','Open the builder and change the drive frequency. Keep the remaining parameters fixed. Save two configurations on either side of the response peak.','builder?robot=capsule','Capsule builder'],
 ['Check repeatability','Use the same target and seed for both candidates in tolerance analysis. Compare the fraction inside the target band. A high nominal response can still be sensitive to component variation.','tolerances?robot=capsule','Tolerance analysis'],
 ['Plan a bench check','Randomise the drive and wall conditions, then freeze the plan before collecting data. Record all repetitions, including failed starts. Treat model predictions as hypotheses until you have physical measurements.','tools/Design','Experiment planner']]],
 ['forecast','Evaluate a motion forecast','Analysis','Use held-out tracks to compare a prediction with a simple baseline.',[
 ['Inspect the source','Review a trajectory from the CC0 artificial microswimmer dataset. The calibration is 0.2802 µm per pixel at 25 frames per second. Check the path for jumps or missing observations.','tools/Data','Trajectory explorer'],
 ['Set the horizon','Choose a five-frame forecast. At 25 frames per second this is 200 ms. Keep the prediction horizon identical across models.','forecast?steps=5','Motion forecast'],
 ['Hold out complete tracks','Use a group split to keep related samples together. Compare errors against the baseline and inspect individual tracks. A lower average can hide a large failure on one trajectory.','track-benchmark?group=1&steps=5','Forecast benchmark'],
 ['Interpret the evidence','Save the split, horizon and method with the result. These measurements assess a microswimmer analysis pipeline. A capsule moving in contact with a wall needs a separate validation dataset.','notebook','Trial vault']]]
]
