# MicroMotion v75 · Inverse design

[Run the capsule example](https://micromotion-lab-preview.vercel.app/robots/inverse) · [Robot studio](https://micromotion-lab-preview.vercel.app/robots/explorer)

## Try a design question

Can a change to the spring bring predicted shuttle travel closer to 1.2 mm at 22 Hz?

1. Open Inverse design. The initial capsule search runs in the browser. It uses a 1.2 mm stroke target, an acceptance band of ±0.12 mm, ±3% variation and seed 8388.
2. Select a row to inspect its changes. The shaded column is the target band. The point shows the nominal prediction. The line spans the empirical 5th to 95th percentiles of the check cases.
3. Choose **Open in studio**. The original assembly becomes the comparison baseline. Inspect the clearance and response curves before saving a revision to a project.
4. To start with a different assembly, open it in Robot studio, then use **Find a design for a target** in Response. Uncheck any inputs that must stay fixed during the search.
5. Copy the page URL after a run to repeat the search. Export **Search JSON** for all assemblies, checks and the selected evaluation. **Trials CSV** contains one row per evaluated design. Blank check columns indicate a design outside the independent check set.

## Reference result

The default search evaluates 96 configurations from 507,343,200 combinations. The highest-ranked alternative changes the spring rate from 46 to 41 N/m. Predicted nominal stroke rises from 0.9432 to 1.2122 mm. The original design meets the band with no warnings in 8 of 256 simulated variations. The alternative meets it in 248 of 256.

These figures describe a particular model, variation assumption, seed and search budget. They do not establish hardware performance or a globally optimal design. The capsule response uses a free linear oscillator. Contact warnings flag cases that need a different model. Lab testing would require independent measurements of the spring, applied force, damping and actual motion.

## How the search works

- All 12 families use the same numerical response functions and warnings as Robot studio. The search changes only the permitted inputs. It preserves other parameters, finishes and assembly choices. An example is a capsule diameter change at a fixed mass. Its new shuttle length can change the clearance even if the nominal response is unchanged.
- Gripper modulus choices use the supported material values plus the starting value. Numeric dimensions follow the Studio input steps plus the starting value. Input limits and omitted physics are defined by each family. The capsule uses independent diameter and mass settings, and independent coil count and spring rate.
- Spaces of 96 combinations or fewer are enumerated. Larger spaces use a Gaussian process with a squared exponential kernel, a categorical mismatch term and incremental Cholesky updates. Starting points include single changes and seeded random samples. Later trials minimise a lower confidence bound over random and local proposals. All proposals chosen for evaluation use the actual analytical model.
- A candidate's loss is log(1 + (nominal absolute error + 0.55 × 90th percentile absolute error) / band), plus twice the simulated miss fraction, twice the warning fraction, four for a nominal warning and 0.035 per changed input. The surrogate learns the centred log of one plus this loss. Nominal warnings exclude a candidate from the shortlist. Eligible designs meeting the nominal target rank ahead of misses, then by lower loss. Ties follow evaluation order.
- The search uses 32 common scenarios. The shortlist keeps up to five alternatives with distinct nominal or percentile responses. A separate stream of 256 scenarios checks the shortlist and starting point with the order fixed. Percentiles include all check responses. Passing cases must also clear the model warnings.
- Perturbations are independent uniform relative offsets clipped at model bounds. Variation applies to continuous inputs even when locked for optimisation. Bead count and categorical choices are fixed. No probability distribution has been inferred from measurements. With zero variation the checks repeat the same inputs.

## Reproduce

Use Node 24 with the repository dependencies. Run `node inverse-test.mjs` for all 24 family and response pairs. Run `npm run test:preview` then `node hosting/client/workspace-test.mjs` to test replay, downloads, mobile layouts, locked inputs, infeasible targets, transfer to Studio and offline use after installation.
