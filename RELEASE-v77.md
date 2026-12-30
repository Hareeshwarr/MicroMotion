# MicroMotion v77 · Is the capsule stopped or is the camera frozen?

[Open Bench check](https://micromotion-lab-preview.vercel.app/research/exeter/analysis#bench) and select **Try sample trace**. The example runs without a camera, live account or lab recording.

![Bench check with the sample recording, selected residual and displacement plots](docs/v77/bench.png)

## Read the example

1. Inspect **Travel**. White shows the model and blue shows a synthetic camera. The gap marks four missing frames. The flat blue section shows repeated values while the model continues to move.
2. Select **Largest error**. At the default settings, the largest absolute difference is at 1.480 s. The two cursors refer to the same instant. Use the slider or arrow keys to inspect neighbouring samples.
3. Change the drive frequency and run the model again. The original recording stays fixed. Compare the signed bias with the mean absolute error. Select **Try sample trace** again only when you want a new sample based on the current simulation.
4. Download the residuals and inspect the source line. A positive residual means the measured displacement exceeded the simulation at that time.

**What the example tests.** The virtual camera samples the model at 25 Hz for two seconds. It retains 47 of 51 samples, applies a 4% scale loss and deterministic jitter, and repeats a reading for 0.320 s. The cause is known because the example injects it. In an actual experiment, check timestamps, raw images and an independent measurement before concluding that the camera froze or that the capsule stopped. This exercise tests analysis and navigation. It cannot validate a capsule against hardware.

## Transfer a video measurement

Open [Video tracker](https://micromotion-lab-preview.vercel.app/tools/Tracker), select **Track marker** and then **Open Bench check**. The new action carries numeric measurements, timestamps, source type and frame annotations. It excludes the video, file name and trial name. The page consumes a temporary record from the current tab's session storage and refuses a record older than two minutes. Reloading the destination does not replay it.

For an explicit record, save **Audit CSV** in Tracker. It includes rejected samples. Use **Import CSV** in Bench check to repeat the comparison. The five-second Tracker practice run and the two-second synthetic camera exercise above are different examples. The Tracker practice run has 26 samples, of which 11 align within the two-second model window, two are flagged and 13 fall outside the window.

## Find an experiment

| [Homepage](https://micromotion-lab-preview.vercel.app/) | [Lab tools](https://micromotion-lab-preview.vercel.app/tools) | [Research](https://micromotion-lab-preview.vercel.app/research?collection=ready) |
| --- | --- | --- |
| <img width="255" alt="Interactive study illustration" src="docs/v77/home.png"> | <img width="255" alt="Bench, design, simulation and analysis workspaces" src="docs/v77/tools.png"> | <img width="255" alt="Five research examples with a direct path to an experiment" src="docs/v77/research.png"> |

- **Homepage.** Drag the illustration or use the arrow keys to rotate it. The link below it opens a related study. The illustration is conceptual.
- **Lab tools.** Choose a workflow to see its instruments. In [All tools](https://micromotion-lab-preview.vercel.app/tools/all), narrow results by category and select the star to keep favourites in that browser. The URL preserves the search and filter choices. Favourites themselves stay local.
- **Research.** Search by author, topic or DOI. The five ready-to-run studies open a comparison directly. For example, **Soft microchannel** opens a mean squared displacement analysis of recorded microswimmer tracks. Those data describe microswimmers, not capsule performance.

## Reproduce the checks

After [installing the dependencies](README.md#run-locally), use Node.js 24 and Chromium.

```sh
npm run test:preview
node hosting/client/workspace-test.mjs
node hosting/client/browser-test.mjs
```

Focused tests cover [the camera fixture](exeter-practice-test.mjs), [search and favourites](toolbox-test.mjs), [research navigation](hub-test.mjs) and [the direct transfer compared with CSV import](hosting/client/bench-test.mjs). Browser viewport tests are emulated. Physical devices, sensors and human-subject performance were outside this review.
