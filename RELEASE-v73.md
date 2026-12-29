# MicroMotion v73 · Engineering studio

[Robot studio](https://micromotion-lab-preview.vercel.app/robots/explorer) · [Saved designs and examples](https://micromotion-lab-preview.vercel.app/robots/designs)

## Does the shuttle still fit?

Open **Saved designs → Shuttle clearance**. The example changes a tungsten shuttle to brass at a fixed mass of 2 g and diameter of 6 mm. Select **Section** for the assembled geometry. Under **Response**, compare the stop clearance with the predicted free stroke.

| Quantity | Tungsten | Brass |
| --- | ---: | ---: |
| Assumed density in g/cm³ | 19.3 | 8.5 |
| Solid cylinder length in mm | 3.665 | 8.322 |
| Stop clearance at rest in mm | 3.112 | 0.784 |
| Free stroke amplitude at 22 Hz in mm | 0.943 | 0.943 |

The new shuttle needs more volume. Its clearance falls below the predicted free stroke. An impact test would be the next step. The linear model cannot predict the post-impact trajectory. Cylinder length uses mass divided by density and cross-sectional area. The estimate omits the mass of the guide and decorative rings. Spring sizing uses the close-coiled approximation with the selected shear modulus and active coil count. Spring reserve subtracts an estimated solid height.

## Compare revisions

1. Choose a model, select a part and change the variant or material. The inspector explains what affects the model. For the coated nanosphere, increase coating thickness above zero to expose the layer.
2. Set a baseline. Change one input, inspect the response curve and read the differences. The ring marks the baseline operating point. Changing the swept input alone moves the point along the same curve.
3. Save a named revision. Save another for the same family, open **Designs**, choose the reference in **Against** and select **Compare**. Use **Restore baseline** to inspect the reference geometry.
4. Export design JSON for a portable copy. Import it under **Saved designs**. Saved revisions use local browser storage, separate from project sync. Clearing site data removes those copies. Shared studio URLs carry parameters and component settings. Revision names stay local.

## Scope

The studio offers two variants per component across 33 component groups in 12 robot families. Material choices control the capsule shuttle density, spring shear modulus and gripper flexure modulus where indicated. Other material finishes are visual. The gripper uses a single-beam approximation. All results are educational estimates without physical validation. The builder and simulator receive supported input parameters only.

Parts CSV records variants and materials. GLB uses metres. STL uses the family’s displayed length unit. Section SVG uses the selected plane. These exports use the assembled concept geometry even when viewing an isolated or exploded part. Concept meshes may overlap. They are unsuitable for fabrication.

## Reproduce the checks

Use Node 24 and the repository's QA dependencies. Run `node designs-test.mjs` to compare every swapped mesh, exercise material choices and round-trip design links. Run `npm run test:preview`, then `node hosting/client/workspace-test.mjs` with Chromium. The browser suite covers five downloads, import rejection, comparison, restoration, local deletion, populated mobile layouts and an offline example after service worker installation.
