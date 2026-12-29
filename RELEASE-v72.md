# MicroMotion v71–72 · From paper to comparison

[Paper library](https://micromotion-lab-preview.vercel.app/research/library) · [Five runnable checks](https://micromotion-lab-preview.vercel.app/research/library?tab=ready) · [Workspace](https://micromotion-lab-preview.vercel.app/workspace)

## v71 · Navigation

Research, protocols, bench analysis, validation and guides now share the workspace rail, mobile drawer, theme controls and keyboard search. The active entry follows the parent section. Opening a step from a protocol keeps a shortcut back to the study. The separate instrument shell retains its full-width stage and workspace shortcut.

## v72 · An experiment you can repeat

1. In **Ready to run**, choose the 300 Hz shear-wave record by Bickerdike and colleagues. Bookmark the source and choose **Add to project**. The default destination creates a local project.
2. Choose **Run comparison**. A 240 fps camera sampling a 300 Hz ideal sinusoid gives an apparent 60 Hz. The first four drive cycles include four sample instants, including time zero. At 1200 fps the apparent frequency is 300 Hz with 17 samples including the endpoint. The chart displays at most 100 camera samples.
3. Add an observation and choose **Save run**. Open the project and select the comparison. MicroMotion recalculates the scalar result and checks agreement within a tolerance of 1e-9 times the larger of one and the magnitude of the saved result. This checks replay consistency only.
4. Export JSON to reopen a comparison on another device. CSV exports chart points. Markdown includes the method and limitations. Treat these files as potentially private.

The other checks examine net displacement in a three-sphere swimmer model, signed capsule travel relative to published peaks and two CC0 Sontakke microswimmer datasets. **Soft microchannel** and **Rigid microchannel** compare mean squared displacement after changing the sampling stride at fixed lag. The capsule practice rows are synthetic. The camera calculation does not recover measured shear waves. Source identifiers alone do not establish experimental equivalence.

## Discovery and updates

- The offline index combines bundled Europe PMC metadata, the research map and curated datasets. The UI deduplicates by normalised DOI when available. Online literature search uses Europe PMC, with a topic-filtered Crossref fallback. Live dataset searches use DataCite, with Figshare as a fallback if the registry is unavailable. The provider is shown with the results. Independent services can be unavailable or return incomplete metadata.
- Save up to eight searches per browser. Refresh compares up to 40 records against up to 500 identifiers per search. The first successful refresh sets a baseline. Switching providers starts a new baseline. New records are relative to the last check and may include older papers entering the result window.
- **Following** offers automatic checks on a library visit after an hour has elapsed. It defaults to off. Responses update the library and the workspace link. No background service, email or account is required.
- Bookmarks, followed searches and their cached metadata stay in this browser. Project sync and project JSON carry project metadata, reference links and editable annotations. Local comparison inputs and observations are omitted. Experiment reports are separate exports. Imported results are recalculated against the current software and local reference data.

## Verification

Run `npm run test:preview` and then `node hosting/client/workspace-test.mjs` with Chrome installed. Automated fixtures exercise bibliographic service changes and search alerts. A separate loopback browser test installs a service worker and opens a calibrated track offline. Browser emulation does not test physical lab devices.
