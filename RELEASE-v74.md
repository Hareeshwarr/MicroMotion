# MicroMotion v74 · Project designs

[Robot studio](https://micromotion-lab-preview.vercel.app/robots/explorer) · [Saved designs](https://micromotion-lab-preview.vercel.app/robots/designs) · [Research projects](https://micromotion-lab-preview.vercel.app/projects) · [Project sync](https://micromotion-lab-preview.vercel.app/sync)

## Move a comparison between devices

1. Open Saved designs and choose the gripper example. It compares a titanium flexure with an aluminium baseline.
2. Select **Save** in Robot studio. Name the revision, then choose **New project** or an existing project under **Save to**. Every save happens locally. A duplicate configuration with the same baseline keeps its existing name and annotation.
3. Use **Open project**. Under the design reference, expand **Details** to add an annotation. **Project designs** lists that project's assemblies. Open a design to inspect its saved baseline. Choose another design from the same family under **Against** to compare the two.
4. To move a copy without an account, choose **Export bundle → Download JSON**. On the other device choose **Research projects → Import project**. This creates a separate local project.
5. Alternatively, sign in to **Project sync** and choose **Upload** or **Sync to cloud**. On the second device, sign in to the same workspace and choose **Download**. Use **Restore baseline** in Robot studio to inspect the original assembly.

## Existing designs and privacy

Standalone revisions remain local. Choose **Add to project** next to a standalone design to copy it into a project. Deleting the standalone copy leaves the project reference intact. Detach a project reference from the project's Details panel. Sync again to update the remote copy.

A project bundle carries names, notes, questions, annotations, references and public model inputs. A robot link reconstructs its family, numerical settings, variants, materials and optional same-family baseline. It omits the camera view, separation, selection, local storage keys, vault IDs and raw measurements. Treat links as readable by anyone who receives them. Open bundles containing designs with v74 or newer. Older clients may reject the new link format.

A standalone design JSON file carries the active design and optional baseline. Project annotations travel in the project bundle. Values are recomputed with the installed model. Existing model assumptions and hardware validation limits still apply.

## Engineering checks

- Run `node design-project-test.mjs` to check all 12 families, canonical settings, malformed links, baseline restoration and duplicate handling.
- Run `npm run test:preview` to check the build and project transfer with simulated Supabase HTTP and two browser stores.
- Run `node hosting/client/workspace-test.mjs` to check Chromium flows including project save, reopen, annotation, export, import and restore.
- The existing project schema and database permissions are unchanged. No live account credentials are needed for these checks.
