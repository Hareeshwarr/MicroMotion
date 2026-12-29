# MicroMotion v68 • Project sync

[Open Project sync](https://micromotion-lab-preview.vercel.app/sync) from My lab or Research projects. The original Sites deployment and its account data stay separate.

## What works without an account

Create a project, add notes and references, and choose Export JSON. Move that file privately to another device, select Import JSON and review the new local project. Import creates a new copy. Existing projects are unchanged. JSON files contain unencrypted project content.

## London pilot

The Vercel pilot comes preconfigured for MicroMotion in London. You can leave the workspace settings closed. A workspace previously saved in your browser takes priority. Choose **Use MicroMotion workspace** to return to the pilot.

Email confirmation is required. Supabase's [default email service](https://supabase.com/docs/guides/auth/auth-smtp) restricts delivery to organization team members. Before a wider rollout, configure a sender and set the [Site URL and allowed redirect](https://supabase.com/dashboard/project/anxboofoxnvgcwohugod/auth/url-configuration) to https://micromotion-lab-preview.vercel.app/sync. Verify sign-up with a real inbox. After confirmation, return to Project sync and sign in explicitly.

The pilot database already has the schema. Do not rerun setup there. Its exposed write functions use invoker rights. They delegate to private functions that check the signed-in owner and expected revision. The optional hosting/client/verify-isolation.sql check uses two temporary identities and rolls back the test data.

For a fresh build of the same pilot, set MM_SUPABASE_URL to https://anxboofoxnvgcwohugod.supabase.co and MM_PUBLISHABLE_KEY to that project's public browser key before running npm run test:preview. The packaged deployment already contains those public settings. An unconfigured source build starts with local transfers only.

## Setting up a separate Supabase workspace

Use a dedicated Supabase project that you own. Run public/micromotion-sync.sql once in its SQL editor. The same file is linked in Connection settings. The migration creates a new table, two restricted write endpoints and their private implementations, and a read policy. It does not change existing project records or Supabase authentication settings.

Enable email and password authentication in Supabase. Set the site URL to your deployed origin with /sync and configure the confirmation email sender and permitted redirects. Confirm that sign-ups, password resets and email delivery meet your requirements before inviting users. The interface supports sign-up, email confirmation through Supabase, password sign-in and sign-out. Password recovery and account removal are administered through Supabase.

Under Connection settings enter the official https://PROJECTREF.supabase.co address and its sb_publishable_ key. Repeat on each device. Never paste a secret key, service-role token or database password. You can also set MM_SUPABASE_URL and MM_PUBLISHABLE_KEY in the build environment to preconfigure an operator-managed workspace. They are embedded in the client bundle and must be public. Per-browser connections take priority.

## Two-device check

1. Create an account, confirm your email if prompted, then sign in. Choose Upload on a local project. The account owns only the copy you explicitly sent.
2. On the second device sign in to the same project and choose Download. Make an edit locally and choose Sync to cloud.
3. Refresh the first device. Choose Update this device. Changes to the same project on both devices are flagged. Keep both locally creates a separate linked copy. Upload as new project creates a separate cloud record. Compare the two copies before discarding either.
4. Remove from cloud deletes only the selected cloud version after confirmation. Removing a local project leaves its cloud copy intact. Sign-out clears the browser tab session and leaves device-local project files in place.

Local copies are visible to anyone using the same browser profile. Use a trusted profile. Connection settings are stored per browser origin and login sessions use session storage. The app refreshes metadata on focus, while upload and download always require an explicit choice. No automatic background transfer or continuous merging is enabled. Keep exports before clearing browser storage or changing sites.

## Scope and tests

Only the research project bundle transfers. It contains the title, research question, notes, topic, pinned titles, annotations and approved links. Raw trials, recordings, frozen plans, signed-in Sites records and local vault identifiers are excluded. Limits are 50 cloud projects per account, 120 references per project and 1.5 MB per bundle. Avoid patient data and other sensitive material.

Use Node 24 on Linux. Run npm ci, npm ci --prefix qa/optics, npm ci --prefix hosting/client, then npm run test:preview. The PostgreSQL test uses PGlite with a simulated auth.uid() and user table. The browser tests run the Supabase SDK against simulated responses. These checks do not establish a live Supabase connection. Confirm email, RLS policies and two-device sync against the chosen workspace before using it for research.

### Project sync browser checks

After `npm run test:preview`, run `node hosting/client/browser-test.mjs`. Set `CHROME_BIN` to the Chrome or Chromium executable if it is outside the usual Linux paths. GitHub Actions also runs this test and saves screenshots under `outputs/browser`.

The test exercises the packaged interface in two isolated browser profiles. It transfers a project, edits both copies, keeps both versions, verifies both JSON downloads, removes the cloud copy and signs out. It checks for overflow at 1440, 390 and 320 pixels. Requests are intercepted locally. The database runs the project SQL in PGlite, while authentication and the HTTP adapter are simulated. The test sends no email and writes no live records.
