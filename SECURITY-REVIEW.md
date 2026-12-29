# MicroMotion Robotics Lab · Security controls assessment

## Scope

MicroMotion Studio application, site worker, local launcher and public response headers, review cycle starting from v51.

## Method

Defensive engineering review, direct observation of published response headers and repeatable positive and negative control tests against the local application.

## Conclusion

The sampled application controls operated as expected in the tested configurations. Production identity provisioning, hosting infrastructure and physical device permissions remain separate assurance items.

## Controls and findings

| Control objective | Evidence and disposition | Remaining scope |
|---|---|---|
| Keep notebooks private between users | The worker filters cloud reads and changes by owner. In-memory two-user tests checked detail and list isolation, including edit and delete. Anonymous requests require sign-in. See test.mjs and controls-test.mjs. | User identity is supplied by the hosting platform. The tests simulate that boundary and use temporary records. |
| Limit shared-review privileges | optical-api-test.mjs covered owner and reviewer roles, invitation revocation, conflicting revisions and image omission. The link key is carried in a fragment. | A person with the link and access to the service may read or comment while it remains enabled. Revoke links after reviews. |
| Prevent private data from entering the public cache | bundle-test.mjs and cache-test.mjs verified the public manifest, credential-free installation and a private API bypass. Only library and track data enter the manifest from the API. Private response policy includes no-store. | Test storage eviction and upgrades on the actual presentation laptop. |
| Preserve notebook metadata and provenance | qa/optics/storage.mjs checked dates, lineage, series metadata and stale edit rejection. Structured imports are recalculated. | A recomputed study cannot establish who collected a sample or whether a device was calibrated. |
| Limit input resources | v52 added bounded UTF-8 JSON reads. Optical project requests are capped at 850,000 bytes and other application JSON requests at 1,300,000 bytes. controls-test.mjs checks multi-byte characters, streamed chunks and size boundaries. | A byte limit does not establish throughput under sustained traffic. |
| Minimise browser privileges | The server limits geolocation, microphone and payment access on HTML responses. It retains camera-dependent workflows. Referrer suppression and MIME sniffing controls were checked on representative public responses. | Native serial, Bluetooth and camera permissions require device-specific review. |
| Restrict executable content | All HTML responses enforce first-party scripts with WebAssembly support, no inline event handlers, restricted workers, no plug-in objects, no base override and same-origin form actions. The build extracts classic scripts and four nested archive pages into first-party files. The 18 isolated tools retain their opaque sandbox. The 3D lab, logger and experiment studio retain their existing permissions model. | The wider policy covering style, media and data connections still runs in report-only mode. Restrict those sources after verifying external literature and hardware workflows. |
| Restore safely after interrupted updates | The cache lifecycle test covered mixed-version and storage allocation failures and preservation of the previous complete release. | Browser storage is subject to user deletion. Export important trials. |

## Assurance limits

This is a scoped internal control assessment aligned with common OWASP control areas. It is not an independent certification or penetration test. It does not issue a security rating or attest to all OWASP ASVS requirements. No production account mutation, private record retrieval, exploit activity or service saturation was required. The laboratory examples are educational. Use synthetic or appropriately approved data.

## Follow-up priorities

1. Before storing sensitive research information, verify identity enforcement, retention and recovery with the hosting operator. Complete the institution’s data protection review.
2. Review media, style and connection sources across representative browsers and check device workflows before tightening the wider policy.
3. Before a larger rollout, establish service targets, monitoring and a capacity test on an isolated deployment with representative data and compute quotas.

Run the source package with Node 24 and Python 3. Install dependencies with `npm ci` and `npm ci --prefix qa/optics`. Run `npm run test:review` for the full regression suite and `node qa/load-local.mjs` for the local synthetic workload. The evidence archive contains the observed headers, per-test logs and deployment checks.


## v55 verification

The build parses each extracted classic script. The instrument test checks the bundled HTML paths, manifests, sandbox flags and all four nested archive pages. It parses non-executable JSON blocks separately. Run the browser snapshot checks at `/instrument-check.html` to compare stable sample settings after opening each instrument in a fresh frame. Playback cursors are excluded. Settings comparisons do not verify calibration or full trajectory recovery.

For a separate disk-backed exercise run `node qa/load-disk.mjs`. It uses synthetic records and a temporary SQLite WAL database. Each cycle solves a model, stores 512 samples, lists records, verifies the sample data, edits the notes, verifies the edit and deletes the record. Distinct worker threads share this database. Timings are local measurements and cannot predict hosted D1 throughput.
