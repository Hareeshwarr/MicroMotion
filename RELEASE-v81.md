# A research homepage for MicroMotion

[Home](https://micromotion-lab-preview.vercel.app/) opens with an interactive illustration of collective motion. Use the arrows to switch to helical propulsion and diffusion. Drag horizontally to rotate a figure or focus it and use the arrow keys. Home resets the angle. The three visuals link to the corresponding studies. Their shapes are illustrative and provide no measurement data.

Both themes use a dark opening scene. The research index, instruments and workspace follow the saved theme. The drawing runs locally, pauses when the page is hidden or the figure is out of view, and starts paused under reduced motion. If frame times remain high it draws fewer particles. This affects only the illustration.

## Reanalyse an observation

Open [microswimmer trajectories](https://micromotion-lab-preview.vercel.app/research#hubNote). Choose a track and move the time slider to see the straight-line displacement from the starting position. Choose **Analyse this track** to open that record at the same time lag in the trajectory workbench. The workbench also calculates mean squared displacement across all starting positions, a distinct statistic with units of µm².

The plot uses eight P2.8 records (data5 through data12) from [Smita Sontakke’s Figshare dataset](https://doi.org/10.6084/m9.figshare.33424420.v2), CC0. The first 51 samples span 0–2 seconds at 25 frames per second. Positions in the bundled records already use micrometres. The display advances by two frames (80 ms), matching the two-frame interval in the workbench. Each path starts at the origin and both axes use the same scale. These particular tracks illustrate a measurement workflow. They cannot establish a population estimate or validate a capsule model.

## Verification

Run `node hub-test.mjs` to compare the displayed distances, timestamps and handoff URLs against all 200 choices of track and time. After `npm run test:preview`, run `node hosting/client/workspace-test.mjs` for the browser flow, viewport checks, offline tests and page budgets. The handoff test opens the seventh record at 1.92 seconds and checks the active analysis window.
