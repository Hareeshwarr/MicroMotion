# MicroMotion v69 · Workspace, research and robot studio

[Workspace](https://micromotion-lab-preview.vercel.app/) · [Research hub](https://micromotion-lab-preview.vercel.app/research) · [Robot studio](https://micromotion-lab-preview.vercel.app/robots/explorer)

## A three-minute investigation

1. Open the workspace. Choose **Compare four runs** to see the drive and wall controls in the Exeter transport exercise. Compare the wall-only condition with the combined condition. Use **View protocol** on the workspace to review the study sequence.
2. Open [Research hub filtered to Exeter](https://micromotion-lab-preview.vercel.app/research?collection=paper&q=exeter). A paper title opens the research graph. The DOI opens the publisher record. Check the material, friction model and experiment conditions before comparing results.
3. In Robot studio select the vibro-impact capsule and choose **Set baseline**. Change drive frequency. The response curve follows that input while the other parameters stay fixed. Compare stroke and natural frequency. Use **Restore baseline** to reproduce the original prediction.

The studio uses simplified models. A curve is a one-factor sensitivity check. It cannot establish causes, physical accuracy or clinical safety. Studio baselines last until cleared, the page is closed or another robot is selected. Visual separation, isolation and rotation do not change model results.

## What changed

- A collapsible sidebar connects ten primary pages. Phones use a menu. Desktop users can collapse the sidebar, and the browser remembers the choice. Search remains available with Ctrl+K or Cmd+K.
- Home offers direct links to all eight study protocols, a four-model shelf and a shortcut to a previously saved study. The workspaces retain their existing URLs.
- Research matches title, topic, institution, author and DOI across 40 distinct papers associated with 18 institutions, plus 28 tool links. The bundled records are a curated selection. Europe PMC is the separate online search. No Semantic Scholar credentials are needed.
- Robot studio adds an expanded viewport, baseline comparisons and a response plot for each of 108 input/output pairs across 12 robots. The plotted samples include the current setting, use the slider step and preserve integer bead counts. The line joins samples visually. The reported range is limited to the sampled points.
- The new font subset uses the existing Inter typeface under the included Open Font License. The full font is retained for other scripts. The studio uses a smaller environment map for lighting. These changes leave the numerical solver unchanged.

## Verification and limits

Run the [portable checks](MIGRATION.md), then run `node hosting/client/workspace-test.mjs` and `node hosting/client/browser-test.mjs` with Chrome or Chromium installed. Set CHROME_BIN for a nonstandard executable path. The GitHub workflow archives screenshots and JSON results.

The browser suite opens ten workspaces at widths of 320, 390, 768, 1024, 1440 and 3840 CSS pixels, alternating light and dark themes. It checks viewport overflow, headings, navigation, filtering, URL state, switching models, restoring a baseline and leaving the expanded view. Chromium intercepts requests against the built files. The tests use isolated storage and synthetic authentication. They do not exercise real accounts or physical phones.

Initial decoded subresource budgets are 680,000 bytes for Home, 580,000 for Research and 1,100,000 for Robot studio. Measurements exclude document HTML and are taken during the test visit. Browser timing samples depend on runner speed, graphics support and caching. No field performance guarantee is implied.

The remaining work includes reducing first-render cost for the 3D view on software renderers, testing physical phones and assistive technology, and configuring a production email sender before allowing public signup.
