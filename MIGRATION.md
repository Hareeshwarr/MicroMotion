# MicroMotion v67 • separate Vercel deployment

[Open the public pilot](https://micromotion-lab-preview.vercel.app/) or [return to the original site](https://micromotion-lab-studio.hareeshwarr.chatgpt.site/).

The first Vercel deployment occupies the production slot of a separate project named micromotion-lab-preview. It has its own public address and blocks search indexing. This is separate from the existing site, domain and database. The app keeps canonical metadata pointing to the original site during evaluation. Never put confidential information on a public demo.

For the v68 pilot, see [Project sync](RELEASE-v68.md) for optional Supabase storage. The original migration below describes the local-only v67 build.

## Work and storage

This release runs calculations through the hosted Node API. Static files include the solver libraries and interactive lab. The public metadata routes can still request live research. The preview uses browser-local records. Legacy ChatGPT login, database records and shared reviews remain on the original site. Records from the two domains are separate even in the same browser. To move work, keep originals and export from each tool. Import only where the destination tool supports that format. Report JSON alone cannot restore a study. The offline installation must be made separately on each host.

## Rebuild

Use a POSIX shell, Node 24, npm and Python 3. Install with `npm ci` followed by `npm ci --prefix qa/optics` and `npm ci --prefix hosting/client`. Run `npm run test:preview` to build, unpack and run both the dedicated hosting checks and the regression suite in portable mode. Run `bash hosting/smoke-container.sh` to test the optional API container with Docker. For the original host use `npm run test:review` in a separate checkout, since the two build modes share the dist directory.

The included GitHub Actions workflow builds and tests pushes to main, pull requests and manual runs. It does not publish a site. It only becomes active when committed to a GitHub repository. No secrets are required for the checks.

## Deploy or roll back

The deployable project is dist/preview without the generated web folder. The Vercel package already has that structure. The build runs node unpack.mjs, verifies the compressed bundle and extracts public assets to web. The API comes from api/[name].js. Deploy this directory through Vercel to the separate preview project. Do not point Vercel at the Sites worker or dev.mjs. Check that your deployment uses the intended team and environment. Use `python hosting/parity.py https://your-deployment.example` on your own public test address after building locally. For a protected preview, use Vercel's authenticated checks instead. Repeat the browser checks in RELEASE-v66.md.

If a new release fails, use Vercel's deployment history to restore the prior successful deployment within that project. Direct users to the original site while diagnosing. Keep the old origin and its data available until migration has been verified.

## Remaining infrastructure

The optional dist/cloud-run directory is a self-contained Docker build context. It exposes /api/health on PORT and uses the same stateless API as the Vercel preview. No Google Cloud deployment or routing change has been made. To enable cross-device records later, implement independent authentication, enforce ownership on every operation, and test export, consent, import and deletion before a cutover. Do not accept identity headers from browsers. DNS, GPU jobs, managed storage and paid monitoring remain unchanged.
