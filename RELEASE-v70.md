# MicroMotion v70 · Public site and laboratory

[Homepage](https://micromotion-lab-preview.vercel.app/) · [Workspace](https://micromotion-lab-preview.vercel.app/workspace) · [Research](https://micromotion-lab-preview.vercel.app/research)

## First visit

The public homepage introduces small-scale robotics. Choose the arrow beside the motion illustration to open a study, or use the previous and next buttons to browse collective motion, helical propulsion and diffusion. These particle drawings illustrate ideas. For quantitative work open the linked protocol and review its assumptions. The drawings pause when out of view, respect reduced motion and use no external assets.

**Explore platform** jumps to design, simulation, testing and analysis. Each leads to a dedicated tool collection. The research section links to capsule transport, recorded swimmer tracks and the research atlas.

## Returning to work

**Enter laboratory** opens the workspace. The installed app also requests this page on launch. The app identity and storage keys are unchanged. A shared trial URL at either entry point opens the workbench.

The workspace lists up to three recently modified projects stored in this browser and three recent tools. It links to an existing study when a plan or comparison is available. Use **My lab** for the full saved work list. Project names can appear during screen sharing on this page. The public homepage does not show this list. Local projects are specific to the browser profile and site. Sync remains optional.

The wordmark returns to the public site. Workspace is available from the sidebar overview, the grid icon on study and instrument pages and the command palette.

## Verification

Run `npm run test:preview` then `node hosting/client/workspace-test.mjs` with Chromium installed. The latter checks 11 routes at 320, 390, 768, 1024, 1440 and 3840 CSS pixels. It covers the menu, motion controls, tool history, local project links, research filters, featured studies and robot comparisons. It installs a fresh service worker on loopback and disables networking to check the home, study and workspace routes. Browser measurements use Chromium emulation. Hardware behaviour and physical validation remain outside these checks.
