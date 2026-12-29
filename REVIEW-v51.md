# MicroMotion v51 review

The review started from v50, commit c021095. Work was split across navigation, scientific results, offline storage and integration. Tests used local synthetic measurements, temporary databases and simulated browser APIs. No live user data was needed. The public deployment check reads published pages and assets.

## Findings and decisions

| Priority | Finding in v50 | Change in v51 | Regression coverage |
|---|---|---|---|
| High | A missing interval could count as stationary motion, including samples beyond the two-second Exeter window. | Check the aligned window only. Break spans and the plotted line at gaps over 100 ms. This is an explicit screening assumption. | exeter-test.mjs |
| High | Identical readings could produce a disagreement under unequal thresholds. | Distinguish threshold mismatch from probe motion exceeding both limits. Retain the timing, coverage and independence checks. | witness-test.mjs |
| High | Reopening a mixed synthetic video and CSV study lost the synthetic label. | Keep declared provenance visible. File labels remain unverified. Preserve notes during timing-only corrections. | witness-test.mjs and qa/optics/run.mjs |
| High | Editing a guest trial title or note reset the creation time, lineage and series metadata. | Update the existing metadata in a transaction, keep measurement history and refuse an intervening change detected during the write. | qa/optics/storage.mjs |
| High | An interrupted update could leave partial cached files. The local launcher could return HTML for unavailable cloud APIs. | Check each cached asset against the build, discard failed updates and return explicit offline API responses. | cache-test.mjs |
| Medium | Studio and page search had different route coverage. Enter on Close could open a result. | Share page routes, add keyboard focus handling and a skip link. | navigation-test.mjs and qa/optics/navigation.mjs |
| Medium | 117 static control occurrences lacked a linked name in the audit, including repeated templates and hidden file inputs. | Link the range labels to inputs and name the file controls. | qa/optics/surface.mjs |
| Medium | A direct paper link could select the newest paper at its institution. Metadata lists could repeat a DOI. | Keep the selected paper first, deduplicate by DOI and filter DataCite dataset results by type. | world-test.mjs and qa/optics/diagnostics.mjs |

## How to repeat

Use Node 24 and Python 3. In the source folder run the following commands.

    npm ci
    npm ci --prefix qa/optics
    npm run test:review

The runner builds the site and executes the root test files, DOM and canvas workflows, storage tests and the telemetry type check. It writes a machine-readable summary, document audit and per-test logs under outputs/review. An unsuccessful check makes the command exit with an error. No test runner is deployed to the public site.

The v51 run passed 50 of 50 checks. The static audit parsed 89 HTML documents, inspected 1,572 control occurrences and checked 2,073 local references. These counts include repeated templates. The cache test checked 269 public assets in each of the hosted and standalone builds. The DOM tests exercise interactions, with simulated layout and browser storage. They do not measure frame rates or establish accessibility compliance.

## Next verification priorities

1. Use My lab → Check workspace layouts. Review all eight workspaces in both themes. The checker offers six viewport sizes including 390 × 844 and 1440 × 900. Save the JSON results, inspect any clipped elements and repeat on iOS Safari and Android Chrome with a hardware keyboard and touch. The managed relay timed out on port 4173 during this review. The configuration and route wiring were checked, but visual results remain unverified.
2. In a clean browser profile, install the offline lab, disconnect, reopen a saved run, then reconnect during a release change. Confirm storage limits and update recovery on real devices.
3. Measure a known displacement with two independently logged sensors and shared timing pulses. Verify sample spacing before choosing a gap limit, then test true motion, a pause, a missing segment and a shared-recorder fault. The current examples are synthetic and cannot establish hardware performance.
4. Keep a separate review for production security and service capacity. These checks cover application behaviour, local data separation and reliability. They do not establish resistance to attacks or a concurrent-user capacity.
