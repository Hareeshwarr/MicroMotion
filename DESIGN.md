# MicroMotion interface review

Keep the simulated instrument usable at the first interaction. Review the current task, then its structure, then surface details. Prefer actual traces and controls to decorative previews. A trial should retain its state while switching between panes or rotating the screen.

- Keep the capsule as the focal point. Labels must follow the parts they describe. Verify the reticle, scale bar and overlays after changing viewport dimensions.
- Keep surfaces and controls neutral, reserve ice blue for plotted signals and amber or red for exceptions and distinguish abnormal states in text. Use tabular numbers and include physical units. Never use status colour alone.
- On narrow screens, put frequent controls within thumb reach. Keep the experiment visible during playback. Put secondary actions behind a labelled control. Prefer one source selector to a wall of tabs. Keep the source, units and validation limits close to the result.
- Test the iframe dimensions, not only the parent window. Check portrait, short landscape, enlarged text, keyboard focus, light and dark modes and reduced motion. Use 44-pixel touch targets where possible.
- A new mockup does not count as verification. After a release open /layout-check.html in the deployed site. It uses same-origin frames at six CSS viewport sizes. Do not report incomplete results as passes. Review the 390 × 844 and 844 × 390 screens visually and test on actual devices when available. Check Experiment studio separately, including selection of a Figshare track and logger handoff.
- When the managed preview service is unavailable, keep the infrastructure issue separate from app defects. The deployed layout check and the offline edition work independently of preview service availability.

## References reviewed

[affectui](https://github.com/flohoeller/affectui) for component sizing and accessible interaction, [design-anti-slop](https://github.com/prathameshagrawal/design-anti-slop) for prioritising structural fixes, [Impeccable](https://github.com/pbakaus/impeccable) for post-build review, [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) for cross-device checks, [Taste](https://github.com/Leonxlnx/taste-skill) for preserving focal detail at each size, and [no-slop-ui](https://github.com/LeoStehlik/no-slop-ui) for dashboard restraint. These informed the design review. The project does not install their agents or runtime components.
