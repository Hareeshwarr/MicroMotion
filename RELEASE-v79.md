# v79 · Finding tools and resuming work

## Try the changes

1. Open [MicroMotion](https://micromotion-lab-preview.vercel.app/). Drag the illustration or use the arrow keys. Press Home or tap the angle readout to reset it. The rotating swarm is a conceptual illustration. The study title opens the experiment.
2. In [Lab tools](https://micromotion-lab-preview.vercel.app/#platform), open Video tracker directly. Each of the four headings still opens its full category.
3. Open search with Ctrl K or Command K. Switch between quick actions, recent tools and favourites. Type “Semantic Scholar” to find the paper library and research graph.
4. In the [workspace](https://micromotion-lab-preview.vercel.app/workspace?study=helix), select a study by name. The URL carries the selection. Protocol progress stays on the current device and the workspace links to the next unfinished step. Filter the model shelf by Nano, Micro or Milli.
5. In the [paper library](https://micromotion-lab-preview.vercel.app/research/library), sort by citations and move between records with Previous and Next. Use the browser Back button on mobile to return to the results. Citation counts describe a dated snapshot and do not measure the validity of an experiment.

## Verification

Run `npm run test:preview` followed by `node hosting/client/workspace-test.mjs` with Chromium installed. The release suite includes checks for angle reset, study deep links, scale filters, command search, paper sorting, mobile history and offline workflows. The viewport matrix covers 320, 390, 768, 1024, 1440 and 3840 CSS pixels. Emulation does not establish device-specific frame rates or iOS Safari behaviour.
