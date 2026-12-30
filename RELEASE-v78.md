# Semantic Scholar in MicroMotion

The paper library shows citations, references and open access status from [Semantic Scholar](https://www.semanticscholar.org/). Open the dated source link to check a paper's current record. The graph's **Citations in library** filter shows only observed links between curated papers. Select a neighbour to see the paper title, then use **Focus this record** to move through the graph. The separate topic and software suggestions are heuristic matches.

## Coverage and interpretation

The bundled snapshot retrieved on 30 December 2026 contains 44 exact DOI matches for 45 curated papers and 13 directed references within that set. The missing DOI, `10.1002/chem.202201278`, has a manual search link. The three datasets are outside the query. New search results outside the snapshot also use manual lookup.

Counts cover the wider Semantic Scholar index. The graph is a subset because providers can omit references and the local collection is small. A missing link does not establish that one paper never cited another. Citations do not verify results or establish agreement. The open access field reflects provider metadata and grants no reuse rights.

## Build and data handling

The deployed site and offline bundle include a public snapshot in `src/scholar-seed.json`. Only the curated DOI list, identifiers, counts, access flags, retrieval time and in-library relationships are retained. For the [Academic Graph batch endpoint](https://api.semanticscholar.org/api-docs/graph), the server compares the DOI returned in each position with the requested DOI ignoring case, then joins reference IDs against matched records. Graph JSON includes the retrieval time, provider ID and the explicit citing and cited DOIs for each edge.

For automatic updates, add `SEMANTIC_SCHOLAR_API_KEY` as a Sensitive, Production-only variable in the Vercel pilot project. Deploy the packaged preview again after adding or rotating the variable. Never put a key in repository files, front-end configuration or logs. Only the production unpack script uses that variable. Each configured production deployment sends one batch without retries. Schedule production builds and other consumers of the same key more than one second apart. This integration has no global lock across concurrent deployments or other applications.

A missing key, timeout, rate limit, malformed response or loss of previously matched records falls back to the bundled snapshot. The build log reports only the chosen source and paper count. When online, the portable client checks a same-origin JSON supplement and accepts newer data. No visitor query, local project or bookmark is sent to the batch API. Offline use returns to the dated built-in snapshot. Counts may differ between snapshots.

## Checks

Run `node scholar-test.mjs` for DOI validation, citation direction, response filtering and mocked error paths. Run `npm run test:preview` and `node hosting/client/workspace-test.mjs` for the release build, mobile navigation and offline checks. The credentialed request path uses a test double in the automated suite.
