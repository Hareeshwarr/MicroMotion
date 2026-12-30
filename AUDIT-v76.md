# MicroMotion v76 · From video to bench review

**Decision** — Keep the public introduction, give experimental work the first row of the [workspace](https://micromotion-lab-preview.vercel.app/workspace), and keep a traceable record of what gets excluded from a comparison.

This review follows a student working from a video and an engineer choosing a design under variation. It covers the portable Vercel pilot. All screenshots use sample data in Chromium.

![The desktop workspace puts planning, tracking, comparison and saved work above the featured study.](docs/v76/final76_workspace1440.png)

## 1. Start a bench trial

**Finding · High priority.** Opening the workspace gave a second prominent route to the robot editor. Measuring a recording and comparing it with a model required finding separate tools. The featured studies also appeared a second time below the robot shelf.

**Change.** The first row follows the work from **Plan a trial** through **Track a marker** to **Bench check**. The fourth action returns to saved work. **All studies** opens the complete protocol list. At 1440 × 900 the full sidebar now fits without scrolling.

| Previous workspace | v76 workspace |
| --- | --- |
| <img src="docs/v76/before76_workspace390.png" width="310" alt="Robot studio first, followed by the planner and saved work"> | <img src="docs/v76/final76_workspace390.png" width="310" alt="Planner, Tracker, Bench check and saved work in sequence"> |

## 2. Find an instrument by task

**Finding · High priority.** An empty search opened the entire directory. A search for “measure a video” could rank a reading guide over the tracker. A fast keypress could select a shortcut from the previous list.

**Change.** Open search with **Ctrl K** or **⌘ K** for eight immediate actions. Type **bench check**, press the down arrow and then Enter. The result opens the comparison panel directly. Keyboard navigation waits for the current query. The original helix optimiser is listed separately as **Parameter optimisation**.

| Previous search | v76 search |
| --- | --- |
| <img src="docs/v76/before76_palette390.png" width="310" alt="Long directory and a clipped placeholder"> | <img src="docs/v76/final76_palette390.png" width="310" alt="The eight most useful actions fit in the search dialog"> |

## 3. Account for every measurement

**Finding · High priority.** A file containing only accepted positions loses the reason for a gap. A line through those gaps can imply continuous observation. This matters when distinguishing a stalled mechanism from tracking loss.

1. In [Video tracker](https://micromotion-lab-preview.vercel.app/tools/Tracker), leave the synthetic practice recording selected and press **Track marker**.
2. Download **Audit CSV**. The file has 26 observations, including 24 accepted readings and two flagged frames.
3. Select the file in [Bench check](https://micromotion-lab-preview.vercel.app/research/exeter/analysis#bench). The first usable sample sets the time and displacement origin. Eleven accepted readings fall inside the two-second simulation. Thirteen accepted readings fall outside it. Two flagged readings are excluded.
4. Save **Residuals CSV**. Each row includes the original CSV line number, aligned time, recorded and simulated displacement, signed residual and a flag for a break before the sample.

<img src="docs/v76/bench76.png" width="330" alt="Blue recorded samples beside solid and dashed simulation traces on a 390 pixel screen">

Each blue point is a measurement. The 5 Hz practice data have a 200 ms interval, so the 100 ms continuity rule leaves them unconnected. With the default simulation, the run gave RMSE 5.234 mm, mean absolute error 4.513 mm and signed bias +4.513 mm. The residual is recorded minus simulated displacement.

**Interpretation.** The practice marker and capsule model are independent synthetic examples. The error checks the software pipeline. It says nothing about the accuracy of a physical capsule. A lab comparison needs a matched mechanism, trigger, direction, calibration, sampling plan and repeat trials. The 100 ms threshold is a software assumption to review against the instrument's sampling rate.

## 4. Choose a design inside the target band

**Finding · High priority.** An electrokinetic example set to 50.485 ± 0.5 µm/s with 18% variation exposed a ranking error. The starting response of 50 µm/s qualifies. An alternative at 51 µm/s is outside the band but had a lower loss.

**Change.** [Inverse design](https://micromotion-lab-preview.vercel.app/robots/inverse) keeps the starting design eligible and ranks warning-free nominal hits first. It scores alternatives within each group. The 256 held-out draws evaluate the selected candidates independently of selection. The interface reports when simulated variations reach model limits and explains that zero variation cannot establish robustness. The regression case is in [inverse-test.mjs](inverse-test.mjs).

## 5. Update the offline lab

**Finding · Medium priority.** Fetching unchanged large assets on every upgrade costs bandwidth and makes updates depend on a complete second transfer.

**Change.** The service worker checks the response origin, media type, policy headers and SHA-256 against the new release before reusing an asset. It fetches pages, public API responses and the application entry point again. It stages the new cache before removing its predecessor.

A controlled local Chromium run with a new cache version and unchanged content fetched about 23.30 MB of bodies on first install and 2.35 MB on upgrade. The 6,143,410-byte MuJoCo module remained readable offline. These figures exclude network overhead and are specific to this test. A release with changed files will transfer more. Offline installation remains opt-in under **My lab**.

## Design references and checks

- [Foxglove layouts](https://docs.foxglove.dev/docs/visualization/layouts) organise views by engineering task. That informed the first row and the direct link to comparison.
- [Rerun timelines](https://rerun.com/docs/data-model/timelines) distinguish a frame index from its sensor time. The residual file keeps source line and aligned time separate so the operator can inspect both.
- Chromium screenshots compare 390 × 844 and 1440 × 900. The responsive suite exercises widths from 320 to 3840. It checks horizontal overflow, headings, theme, selected resource budgets and critical workflows.
- A targeted axe-core scan of the workspace and open search at both sizes, plus mobile Lab tools, Bench check and Inverse design, reported no violations for the selected WCAG 2.0 and 2.1 A and AA rules after the fixes. The scan used injected local test code. It does not establish accessibility conformance. Real iOS devices, assistive technology, lab hardware and production load still need independent testing.

### Reproduce

From a checkout with the [documented dependencies](README.md#run-locally), use Node.js 24 and Chrome or Chromium.

```sh
npm run test:preview
node hosting/client/workspace-test.mjs
node hosting/client/browser-test.mjs
```

The [bench regression](hosting/client/bench-test.mjs) downloads an actual practice export, imports it and checks each residual row. The [offline test](hosting/client/offline-test.mjs) forces a cache revision and a missing stylesheet. The sync tests use isolated browser stores and mocked account endpoints. No lab recordings or production accounts are required.
