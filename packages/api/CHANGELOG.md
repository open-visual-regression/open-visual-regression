# @ovr/api

## 0.5.27

### Patch Changes

- [#923](https://github.com/open-visual-regression/open-visual-regression/pull/923) [`04ffe77`](https://github.com/open-visual-regression/open-visual-regression/commit/04ffe777ae5aa9df4306dab71c6dfcb42cef07e9) Thanks [@tgfischer](https://github.com/tgfischer)! - Snapshots that looked different when they were retried are flagged `flaky`.

## 0.5.26

### Patch Changes

- [#903](https://github.com/open-visual-regression/open-visual-regression/pull/903) [`a85429c`](https://github.com/open-visual-regression/open-visual-regression/commit/a85429c3198598662eeda4c34ea4b0fe18327050) Thanks [@tgfischer](https://github.com/tgfischer)! - The duration chart on the insights tab includes pull request builds, so it covers the same builds as the recent history card.

## 0.5.25

### Patch Changes

- [#883](https://github.com/open-visual-regression/open-visual-regression/pull/883) [`3293486`](https://github.com/open-visual-regression/open-visual-regression/commit/3293486ce6488791cf35085e06a4dc906802324f) Thanks [@tgfischer](https://github.com/tgfischer)! - Open a snapshot from the snapshots page and go through the rest with previous and next, in the same order and with the same filters, across projects.

- [#895](https://github.com/open-visual-regression/open-visual-regression/pull/895) [`aa701a6`](https://github.com/open-visual-regression/open-visual-regression/commit/aa701a68c276258ef703bc8bba4200406272c4a0) Thanks [@tgfischer](https://github.com/tgfischer)! - The insights tab charts how long a snapshot took in main branch builds, next to the median from new builds. Upgrading runs a quick migration that adds a table.

- [#874](https://github.com/open-visual-regression/open-visual-regression/pull/874) [`056e4f1`](https://github.com/open-visual-regression/open-visual-regression/commit/056e4f1e029c38f794094f68443028678095c608) Thanks [@tgfischer](https://github.com/tgfischer)! - The build and snapshot pages show the same duration as the slowest snapshots list. Older snapshots without a recorded duration show none.

- [#894](https://github.com/open-visual-regression/open-visual-regression/pull/894) [`347212a`](https://github.com/open-visual-regression/open-visual-regression/commit/347212a4cc77e6282e74b6e2c1114fc292bee6b8) Thanks [@tgfischer](https://github.com/tgfischer)! - A new insights tab on the snapshot page shows how the snapshot did in its last 50 builds.

- [#877](https://github.com/open-visual-regression/open-visual-regression/pull/877) [`4865945`](https://github.com/open-visual-regression/open-visual-regression/commit/4865945c7f8f0f31dbdf87b151125f0d304ae26d) Thanks [@tgfischer](https://github.com/tgfischer)! - Sort a build's snapshots by status, name, or duration, in either direction. Previous and next on the snapshot page follow the order you picked.

- [#887](https://github.com/open-visual-regression/open-visual-regression/pull/887) [`0e43965`](https://github.com/open-visual-regression/open-visual-regression/commit/0e43965b9025f04c396fc1ba1409e2e3562c5ea0) Thanks [@tgfischer](https://github.com/tgfischer)! - `--only-affected` with `--base-branch` only takes the snapshots a stacked pull request's own changes can affect, and reuses the rest from its parent build.

- [#884](https://github.com/open-visual-regression/open-visual-regression/pull/884) [`b731b14`](https://github.com/open-visual-regression/open-visual-regression/commit/b731b14167146d5bbe24bfb52f5abecea2310b6f) Thanks [@tgfischer](https://github.com/tgfischer)! - Compare a stacked pull request with its parent build, the build of the pull request below it, by passing `--base-branch`. Each pull request then only shows its own changes.

- [#886](https://github.com/open-visual-regression/open-visual-regression/pull/886) [`2a78fd7`](https://github.com/open-visual-regression/open-visual-regression/commit/2a78fd777332fa5a5c62a11c7af42bb2b9badd21) Thanks [@tgfischer](https://github.com/tgfischer)! - A stacked build waits up to 5 minutes for its parent build to be uploaded. Set `OVR_PARENT_BUILD_WAIT_MINUTES` to change that.

- [#885](https://github.com/open-visual-regression/open-visual-regression/pull/885) [`7eca1ad`](https://github.com/open-visual-regression/open-visual-regression/commit/7eca1adfe6139331820866976a2751250c022796) Thanks [@tgfischer](https://github.com/tgfischer)! - A stacked build waits for its parent build before it's compared, so you can push a whole stack at once.

## 0.5.24

### Patch Changes

- [#847](https://github.com/open-visual-regression/open-visual-regression/pull/847) [`fe9d5a6`](https://github.com/open-visual-regression/open-visual-regression/commit/fe9d5a680e97e854dad6b81177e62d6b3663bfd9) Thanks [@tgfischer](https://github.com/tgfischer)! - **view code** on the snapshot page opens the snapshot's code on GitHub. It shows for builds uploaded with this CLI version or newer, in projects with a git integration.
- Updated dependencies [[`fe9d5a6`](https://github.com/open-visual-regression/open-visual-regression/commit/fe9d5a680e97e854dad6b81177e62d6b3663bfd9)]:
  - @ovr/storybook-compat@0.4.6

## 0.5.23

### Patch Changes

- [#840](https://github.com/open-visual-regression/open-visual-regression/pull/840) [`feb6128`](https://github.com/open-visual-regression/open-visual-regression/commit/feb61280315f755d9bcbcfdb49e6fd76c6ebcab1) Thanks [@tgfischer](https://github.com/tgfischer)! - The overview page charts how long snapshots take each day, starting from this version. Upgrading runs a quick migration that adds two tables.

- [#838](https://github.com/open-visual-regression/open-visual-regression/pull/838) [`e49aa1d`](https://github.com/open-visual-regression/open-visual-regression/commit/e49aa1df964328946de1edf7ab4a963e7faf4ed0) Thanks [@tgfischer](https://github.com/tgfischer)! - The overview page lists the 25 slowest snapshots on main, with a small graph of their recent durations. Upgrading replaces an index on the snapshots table. Builds keep running while it does, but it can take a few minutes on large installs.

## 0.5.22

### Patch Changes

- [#791](https://github.com/open-visual-regression/open-visual-regression/pull/791) [`59287d2`](https://github.com/open-visual-regression/open-visual-regression/commit/59287d29c32f3e0611dde76d5915f5729b361399) Thanks [@tgfischer](https://github.com/tgfischer)! - Background jobs run on BullMQ 6, and queued jobs carry over. The `ovr_queue_jobs` metric no longer reports `state="paused"`, which was always zero, so drop it from any alerts.

- [#825](https://github.com/open-visual-regression/open-visual-regression/pull/825) [`a549616`](https://github.com/open-visual-regression/open-visual-regression/commit/a5496168ebfac5c8ae7fb3f5925c0852e51db4f6) Thanks [@tgfischer](https://github.com/tgfischer)! - The users list shows people your identity provider deactivated as `deactivated`, so you can tell who no longer has access.

- [#828](https://github.com/open-visual-regression/open-visual-regression/pull/828) [`22ea509`](https://github.com/open-visual-regression/open-visual-regression/commit/22ea509940b5aa08657fd17c144c95ab74c3051a) Thanks [@tgfischer](https://github.com/tgfischer)! - The overview page charts the builds published per hour over the past three days, broken down by status.

- [#829](https://github.com/open-visual-regression/open-visual-regression/pull/829) [`2ac09b3`](https://github.com/open-visual-regression/open-visual-regression/commit/2ac09b3f62814a9351bba1b870d938b0bc71e3d0) Thanks [@tgfischer](https://github.com/tgfischer)! - The overview page also charts the snapshots processed per hour over the past three days. It starts empty and fills in as builds finish after you upgrade.

- [#807](https://github.com/open-visual-regression/open-visual-regression/pull/807) [`1699a22`](https://github.com/open-visual-regression/open-visual-regression/commit/1699a220d59d272450c8670dd848c89efead3d55) Thanks [@tgfischer](https://github.com/tgfischer)! - Removing someone from OVR now ends their access. Before, they could stay signed in and sign back in.

## 0.5.21

### Patch Changes

- [#762](https://github.com/open-visual-regression/open-visual-regression/pull/762) [`1de5d7e`](https://github.com/open-visual-regression/open-visual-regression/commit/1de5d7e3a10596a84b4bd8ed8b138e7c0c2a65e4) Thanks [@tgfischer](https://github.com/tgfischer)! - Builds list and build pages mark a rebuild or CI re-run of the same commit with a "run 2", "run 3" badge, so its builds can be told apart. The builds API returns it as `runNumber`.

- [#766](https://github.com/open-visual-regression/open-visual-regression/pull/766) [`07870f6`](https://github.com/open-visual-regression/open-visual-regression/commit/07870f666ef6f72d00ef1826bddc152d3ca3e078) Thanks [@tgfischer](https://github.com/tgfischer)! - `ovr.config` groups diff settings under `diff`: `diff.threshold` replaces the deprecated `diffThreshold`, which still works with a warning, and `diff.highlight` replaces the organization's diff highlight for a build.

- [#767](https://github.com/open-visual-regression/open-visual-regression/pull/767) [`db1a99d`](https://github.com/open-visual-regression/open-visual-regression/commit/db1a99d0571ee22f5e053a711f283ccff06fc2f9) Thanks [@tgfischer](https://github.com/tgfischer)! - The organization's diff highlight setting under **Settings → Builds** is removed. Diff images now default to smart, which outlines each element that changed. To keep marking every changed pixel, set `diff: { highlight: "exact" }` in `ovr.config`, or `parameters.ovr.diff.highlight` on a story.
- Updated dependencies [[`7d72993`](https://github.com/open-visual-regression/open-visual-regression/commit/7d72993f0961959160f15a742ec8d0d4bc4c554b)]:
  - @ovr/storybook-compat@0.4.5

## 0.5.20

### Patch Changes

- [#739](https://github.com/open-visual-regression/open-visual-regression/pull/739) [`6e0ed81`](https://github.com/open-visual-regression/open-visual-regression/commit/6e0ed8103277260a1d59e3e55ac4562ca52da003) Thanks [@tgfischer](https://github.com/tgfischer)! - **Breaking:** git integrations post GitHub checks, under the same names as the old commit statuses, as the deployment's GitHub App. Access tokens are no longer supported, and stored tokens are deleted.
  - Set up a [GitHub App](https://docs.openvisualregression.com/self-hosting/github-app) with the **Checks: Read and write** permission, and install it on your repositories.
  - If branch protection requires OVR's check from a specific source, change it to the App.
  - Once the upgrade has finished, remove `OVR_GIT_TOKEN_ENCRYPTION_KEY` and `auth.gitTokenEncryptionKey`.

- [#734](https://github.com/open-visual-regression/open-visual-regression/pull/734) [`2f7dce8`](https://github.com/open-visual-regression/open-visual-regression/commit/2f7dce800370e01bca8da8beef143fae4e28ea44) Thanks [@tgfischer](https://github.com/tgfischer)! - Snapshots with no baseline to compare against are flagged `new`, so you can filter a build's snapshots to them in the app or with `ovr snapshots list --flag new`.

- [#753](https://github.com/open-visual-regression/open-visual-regression/pull/753) [`28ee9c4`](https://github.com/open-visual-regression/open-visual-regression/commit/28ee9c4e77d20ecc2aaf50c0fc4ad263f09406ea) Thanks [@tgfischer](https://github.com/tgfischer)! - The project filter on the builds and snapshots pages has a search field that finds any project in the organization by name, including ones beyond the first 100 it lists.

- [#732](https://github.com/open-visual-regression/open-visual-regression/pull/732) [`e44e868`](https://github.com/open-visual-regression/open-visual-regression/commit/e44e868d69904e015ca74696028d9a6b9b11f1c8) Thanks [@tgfischer](https://github.com/tgfischer)! - Set `reducedMotion: true` in `ovr.config` or a story's `parameters.ovr` to capture with `prefers-reduced-motion: reduce`, so components that honor it no longer differ between captures because of their animations.

- [#745](https://github.com/open-visual-regression/open-visual-regression/pull/745) [`03dcfa1`](https://github.com/open-visual-regression/open-visual-regression/commit/03dcfa1ac0b46df7afa82c25b39972b00fa8e415) Thanks [@tgfischer](https://github.com/tgfischer)! - The users page loads more users as you scroll, so organizations with more than 50 users and invitations no longer have everyone after the first 50 missing.
- Updated dependencies [[`e44e868`](https://github.com/open-visual-regression/open-visual-regression/commit/e44e868d69904e015ca74696028d9a6b9b11f1c8)]:
  - @ovr/storybook-compat@0.4.4

## 0.5.19

### Patch Changes

- [#721](https://github.com/open-visual-regression/open-visual-regression/pull/721) [`ba9518f`](https://github.com/open-visual-regression/open-visual-regression/commit/ba9518f1f615e2b61be323d074ff5bbf00c2fe9b) Thanks [@tgfischer](https://github.com/tgfischer)! - Snapshots on iPhone and iPad no longer appear shrunk after moving to the next or previous snapshot. The snapshot API also returns each image's pixel `imageWidth` and `imageHeight`.

## 0.5.18

### Patch Changes

- [#711](https://github.com/open-visual-regression/open-visual-regression/pull/711) [`c36ae3c`](https://github.com/open-visual-regression/open-visual-regression/commit/c36ae3c5a448c11b0c30ae287296b8052dbce351) Thanks [@tgfischer](https://github.com/tgfischer)! - Set `deviceScaleFactor` in `ovr.config.ts` (1 to 3) for sharper snapshots, shown at the same size in the snapshot viewer. Changing it changes every snapshot once.

- [#702](https://github.com/open-visual-regression/open-visual-regression/pull/702) [`93e9cde`](https://github.com/open-visual-regression/open-visual-regression/commit/93e9cdef9a041c266e67d9ff5cd52439e2cb4c62) Thanks [@tgfischer](https://github.com/tgfischer)! - `--only-affected` counts only your branch's own changes, so commits merged to the main branch since its last build no longer capture extra stories. Those commits can still show up as diffs until the main branch builds again.
- Updated dependencies [[`c36ae3c`](https://github.com/open-visual-regression/open-visual-regression/commit/c36ae3c5a448c11b0c30ae287296b8052dbce351), [`2e1a059`](https://github.com/open-visual-regression/open-visual-regression/commit/2e1a059607b72092793500c06e367b57a32cd9d1), [`8e9b5bc`](https://github.com/open-visual-regression/open-visual-regression/commit/8e9b5bc0dceefe3fe96cabe76aeb6168d5edda6e), [`5832fc0`](https://github.com/open-visual-regression/open-visual-regression/commit/5832fc07ec1f3872f60bc0e887562020ec77f234), [`4afef03`](https://github.com/open-visual-regression/open-visual-regression/commit/4afef03d8e89a081fd44f79ab6d7ce0b276abf16)]:
  - @ovr/storybook-compat@0.4.3

## 0.5.17

### Patch Changes

- [#697](https://github.com/open-visual-regression/open-visual-regression/pull/697) [`54e9ad9`](https://github.com/open-visual-regression/open-visual-regression/commit/54e9ad92f92e4da8c19ad8f54315f3a66f476ab8) Thanks [@tgfischer](https://github.com/tgfischer)! - The baseline Storybook link serves the baseline's Storybook at its own address instead of redirecting to the build, so story links copied from it keep following the baseline.

## 0.5.16

### Patch Changes

- [#655](https://github.com/open-visual-regression/open-visual-regression/pull/655) [`f603814`](https://github.com/open-visual-regression/open-visual-regression/commit/f60381443210b09c406f9a1a8e9ad0f38a2f337f) Thanks [@tgfischer](https://github.com/tgfischer)! - Projects can report to one combined status check per commit, instead of posting their own. Add `ovr commits finalize --commit <sha>` after CI's uploads first, then switch on **combined status check** in each project's settings and require the new `Open Visual Regression` check in branch protection.

  A build with no changes and one with changes within its threshold now both post "no visible changes".

## 0.5.15

### Patch Changes

- [#676](https://github.com/open-visual-regression/open-visual-regression/pull/676) [`161e8f4`](https://github.com/open-visual-regression/open-visual-regression/commit/161e8f42450600a6069b4f887a812f84987b0657) Thanks [@tgfischer](https://github.com/tgfischer)! - Projects can turn off **reload page between screenshots** in their settings to capture about a third faster, at the risk of one story's state changing the next story's snapshot.

## 0.5.14

### Patch Changes

- [#661](https://github.com/open-visual-regression/open-visual-regression/pull/661) [`dd4a79e`](https://github.com/open-visual-regression/open-visual-regression/commit/dd4a79e4eb84ee145f5bd9dfd5d0d09f997ad895) Thanks [@tgfischer](https://github.com/tgfischer)! - Admins can create organization API keys under **Settings → Organization**. One key uploads to any project, so CI needs one secret. Name the project with `project` in `ovr.config` or `--project`.

- [#664](https://github.com/open-visual-regression/open-visual-regression/pull/664) [`138e3e6`](https://github.com/open-visual-regression/open-visual-regression/commit/138e3e63294ba3ae9b2138bc340ac3690bd5bede) Thanks [@tgfischer](https://github.com/tgfischer)! - **Breaking:** CI jobs can no longer upload with their OIDC token, and `OVR_TRUSTED_ISSUERS` (Helm: `auth.trustedIssuers`) is removed. Upload with an organization API key instead.

## 0.5.13

### Patch Changes

- [#633](https://github.com/open-visual-regression/open-visual-regression/pull/633) [`eb05f42`](https://github.com/open-visual-regression/open-visual-regression/commit/eb05f422834ad8df0c7c3338bd51ef8279c06a71) Thanks [@tgfischer](https://github.com/tgfischer)! - CI jobs can upload without an API key: set `OVR_TRUSTED_ISSUERS` (Helm: `auth.trustedIssuers`), give GitHub Actions jobs `id-token: write`, and set `project` in `ovr.config`. See [Trusted issuers](https://docs.openvisualregression.com/self-hosting/trusted-issuers).

## 0.5.12

### Patch Changes

- [#638](https://github.com/open-visual-regression/open-visual-regression/pull/638) [`95ba77d`](https://github.com/open-visual-regression/open-visual-regression/commit/95ba77d4920f66731b01f7fdb9c25a13cd44b6d7) Thanks [@tgfischer](https://github.com/tgfischer)! - Admins can show a banner above the navigation bar to everyone who's signed in, with inline links like `[#ops](https://...)`, under **Settings → Organization**.

- [#623](https://github.com/open-visual-regression/open-visual-regression/pull/623) [`a422f44`](https://github.com/open-visual-regression/open-visual-regression/commit/a422f44c0f1627539381040d76bb550dd34f4a09) Thanks [@tgfischer](https://github.com/tgfischer)! - Diffs tint removed or changed content red on the baseline and added or changed content green on the new snapshot, so moved content and changed spacing read like a code diff. Diffs from before the upgrade keep one overlay.

- [#629](https://github.com/open-visual-regression/open-visual-regression/pull/629) [`3e11bb0`](https://github.com/open-visual-regression/open-visual-regression/commit/3e11bb01c2fdfd2b067e273a23c8322a78e65dd4) Thanks [@tgfischer](https://github.com/tgfischer)! - Deleting a user no longer deletes the projects they created, along with every build in them. The projects stay, with no creator.

## 0.5.11

### Patch Changes

- [#621](https://github.com/open-visual-regression/open-visual-regression/pull/621) [`89b938f`](https://github.com/open-visual-regression/open-visual-regression/commit/89b938f07ab0358db90702b46a3d1c115601103e) Thanks [@tgfischer](https://github.com/tgfischer)! - Diff images use the **exact** highlight by default. **smart** is now labeled beta in **Settings → Builds**.

## 0.5.10

### Patch Changes

- [#589](https://github.com/open-visual-regression/open-visual-regression/pull/589) [`3afcaea`](https://github.com/open-visual-regression/open-visual-regression/commit/3afcaeaad55b57de120525e896376edf6fdba27a) Thanks [@tgfischer](https://github.com/tgfischer)! - Admins can choose how diff images highlight changes under **Settings → Builds**. Pick **exact** to highlight every changed pixel, as before.

## 0.5.9

### Patch Changes

- [#581](https://github.com/open-visual-regression/open-visual-regression/pull/581) [`80bab2d`](https://github.com/open-visual-regression/open-visual-regression/commit/80bab2d587d816b11e9d15c080c1ffc815cf5c78) Thanks [@tgfischer](https://github.com/tgfischer)! - `ovr upload storybook` takes `--pull-request <number>`, and `ovr builds detail` shows the build's pull request.

## 0.5.8

### Patch Changes

- [#535](https://github.com/open-visual-regression/open-visual-regression/pull/535) [`f2cdf08`](https://github.com/open-visual-regression/open-visual-regression/commit/f2cdf089f02bb377005b06d6780c0db7ec97e9ad) Thanks [@tgfischer](https://github.com/tgfischer)! - Personal access tokens can be allowed to cancel and rebuild builds and snapshots. Pick the permission when creating the token; existing tokens stay read-only.

- [#536](https://github.com/open-visual-regression/open-visual-regression/pull/536) [`0d071e2`](https://github.com/open-visual-regression/open-visual-regression/commit/0d071e2c5e1b551d534b949562a6df00efaf0e84) Thanks [@tgfischer](https://github.com/tgfischer)! - Personal access tokens can be allowed to approve and reject snapshots. Pick the permission when creating the token. Removing a vote still needs the web app.

- [#529](https://github.com/open-visual-regression/open-visual-regression/pull/529) [`54bc735`](https://github.com/open-visual-regression/open-visual-regression/commit/54bc735e56c108919283cd3c90897c65010a64a0) Thanks [@tgfischer](https://github.com/tgfischer)! - The snapshots page shows each project's current baselines, instead of its latest main build with snapshots still in review or in flight. The status and baseline filters are gone from it.

## 0.5.7

### Patch Changes

- [#518](https://github.com/open-visual-regression/open-visual-regression/pull/518) [`a5de392`](https://github.com/open-visual-regression/open-visual-regression/commit/a5de392712d79a710a8cb0620ee083e9fa4705f4) Thanks [@tgfischer](https://github.com/tgfischer)! - Skipped snapshots show the baseline they keep in snapshot grids instead of "no preview". Upgrading adds a column and index to snapshots; snapshots skipped earlier are unchanged.

## 0.5.6

### Patch Changes

- [#512](https://github.com/open-visual-regression/open-visual-regression/pull/512) [`00c28b4`](https://github.com/open-visual-regression/open-visual-regression/commit/00c28b42590817756c2fd1ccc742a57abd62f22e) Thanks [@tgfischer](https://github.com/tgfischer)! - Projects can publish commit statuses as a GitHub App instead of with a personal token. When the deployment has an App configured, choose "github app" under the project's git integration settings.

## 0.5.5

### Patch Changes

- [#498](https://github.com/open-visual-regression/open-visual-regression/pull/498) [`1ce7c07`](https://github.com/open-visual-regression/open-visual-regression/commit/1ce7c073cc1af4371be0cc4529f7a17a4ab29487) Thanks [@tgfischer](https://github.com/tgfischer)! - The snapshots page no longer repeats snapshots once per build. It shows each project's latest main build, or in-flight snapshots on any build when filtered to queued or processing.

## 0.5.4

### Patch Changes

- [#493](https://github.com/open-visual-regression/open-visual-regression/pull/493) [`dfd4571`](https://github.com/open-visual-regression/open-visual-regression/commit/dfd457143f8fddcfbdfc981d8c0e244fe7f3a358) Thanks [@tgfischer](https://github.com/tgfischer)! - Branch builds are compared against main at their merge base, so changes main made after the branch was cut no longer show up as the branch's own. This needs the full git history (`fetch-depth: 0`).

- [#479](https://github.com/open-visual-regression/open-visual-regression/pull/479) [`74b77e8`](https://github.com/open-visual-regression/open-visual-regression/commit/74b77e87cef549db2931d5eb2253a54c74d9e003) Thanks [@tgfischer](https://github.com/tgfischer)! - `snapshots.listStatuses`, `listBrowsers`, `listViewports` and `listFlags` return the options across every build when no `buildId` is given.

- [#478](https://github.com/open-visual-regression/open-visual-regression/pull/478) [`86af061`](https://github.com/open-visual-regression/open-visual-regression/commit/86af0617a3af2c134c8f3942800c139e12649455) Thanks [@tgfischer](https://github.com/tgfischer)! - `snapshots.list` lists every build's snapshots when no `buildId` is given, sorted by status or alphabetically, with each snapshot's build and project. Upgrading adds an index on snapshots without locking the table.

- [#480](https://github.com/open-visual-regression/open-visual-regression/pull/480) [`ae2504c`](https://github.com/open-visual-regression/open-visual-regression/commit/ae2504ccd335bdb4e213982749565e89baf4d2a9) Thanks [@tgfischer](https://github.com/tgfischer)! - `snapshots.list` filters by `projectIds`, and `baseline: true` keeps only snapshots that are their project's current baseline.

## 0.5.3

### Patch Changes

- [#472](https://github.com/open-visual-regression/open-visual-regression/pull/472) [`7afb831`](https://github.com/open-visual-regression/open-visual-regression/commit/7afb831f475a3451d9c7744583d5aefc2392068f) Thanks [@tgfischer](https://github.com/tgfischer)! - The snapshot page now shows the baseline for skipped, errored, and canceled snapshots, not only for snapshots that were compared.

- [#476](https://github.com/open-visual-regression/open-visual-regression/pull/476) [`9caa71f`](https://github.com/open-visual-regression/open-visual-regression/commit/9caa71f69f9f64d008ae71f12ee80650c01cc7ce) Thanks [@tgfischer](https://github.com/tgfischer)! - Stories with a canvas, video, iframe, or shadow DOM are retaken until two screenshots match, so animating charts no longer flake. Set `screenshotStability` in `ovr.config.ts` or `parameters.ovr` to change it.

- Updated dependencies [[`8db0612`](https://github.com/open-visual-regression/open-visual-regression/commit/8db0612ae6e6a2cd289a93ea8ec3c2f193f7cb5d), [`9caa71f`](https://github.com/open-visual-regression/open-visual-regression/commit/9caa71f69f9f64d008ae71f12ee80650c01cc7ce), [`8d8e5be`](https://github.com/open-visual-regression/open-visual-regression/commit/8d8e5beed481201fcaa798d2c476067c2ec72efb)]:
  - @ovr/storybook-compat@0.4.2

## 0.5.2

### Patch Changes

- [#454](https://github.com/open-visual-regression/open-visual-regression/pull/454) [`7a73f92`](https://github.com/open-visual-regression/open-visual-regression/commit/7a73f92fcdbd28af33cb9b8b0b96b3bc66f9be70) Thanks [@tgfischer](https://github.com/tgfischer)! - External hosts aren't blocked by default. Set `blockExternalRequests` in `ovr.config.ts` to block them, either all (`true`) or all but some (`{ allow: ["images.example.com"] }`), and override it for one story with `parameters.ovr.blockExternalRequests`. Stories that load images or fonts from another host may change once, since those now load.

- Updated dependencies [[`7a73f92`](https://github.com/open-visual-regression/open-visual-regression/commit/7a73f92fcdbd28af33cb9b8b0b96b3bc66f9be70)]:
  - @ovr/storybook-compat@0.4.1

## 0.5.1

### Patch Changes

- [#415](https://github.com/open-visual-regression/open-visual-regression/pull/415) [`1784c87`](https://github.com/open-visual-regression/open-visual-regression/commit/1784c87b7a55ef8b685122595695f2584b4cf448) Thanks [@tgfischer](https://github.com/tgfischer)! - Pull request builds now show the same flaky snapshots as main-branch builds. `flags[].matchesEarlierVariant` is deprecated and always false.

## 0.5.0

### Minor Changes

- [#389](https://github.com/open-visual-regression/open-visual-regression/pull/389) [`8e45f3a`](https://github.com/open-visual-regression/open-visual-regression/commit/8e45f3a709ea77e73beaad2fc96a1b1dcf407960) Thanks [@tgfischer](https://github.com/tgfischer)! - Add `processingMs` to the snapshots in `snapshots.list`, and show it on snapshot cards in a build, next to the browser and viewport.

## 0.4.0

### Minor Changes

- [#338](https://github.com/open-visual-regression/open-visual-regression/pull/338) [`8f8c3fb`](https://github.com/open-visual-regression/open-visual-regression/commit/8f8c3fb945d6f91412f59d578b9bddf50a894048) Thanks [@tgfischer](https://github.com/tgfischer)! - API responses include the server's version in the `x-ovr-version` header, and the CLI says when a command needs a newer server.

- [#336](https://github.com/open-visual-regression/open-visual-regression/pull/336) [`23dce06`](https://github.com/open-visual-regression/open-visual-regression/commit/23dce063717c0cbb8b78a6b8ee7048287057848c) Thanks [@tgfischer](https://github.com/tgfischer)! - Add `flags` to snapshot responses: flag names in `snapshots.list`, and each flag with its details in `snapshots.getOne`. `isFlaky` and `hasUncaughtPageError` are deprecated.

- [#339](https://github.com/open-visual-regression/open-visual-regression/pull/339) [`dd78378`](https://github.com/open-visual-regression/open-visual-regression/commit/dd78378a08d5225a897ba1c8124bc0f8252f913b) Thanks [@tgfischer](https://github.com/tgfischer)! - Add `ovr snapshots history` to show a snapshot's screenshot across recent builds.

## 0.3.0

### Minor Changes

- [#307](https://github.com/open-visual-regression/open-visual-regression/pull/307) [`1a46b57`](https://github.com/open-visual-regression/open-visual-regression/commit/1a46b5760e151026056a0f7b5162b8991e97806c) Thanks [@tgfischer](https://github.com/tgfischer)! - Show when flaky detection last ran and add a "run now" button to the jobs page. Running saves any unsaved changes first, so it runs with the settings on screen. The button is disabled with a spinner while a run is in progress, and the page refreshes until the run finishes. Starting a run is refused when flaky detection is disabled or already running.

## 0.2.6

### Patch Changes

- [#303](https://github.com/open-visual-regression/open-visual-regression/pull/303) [`f059de4`](https://github.com/open-visual-regression/open-visual-regression/commit/f059de4dd22306ed975024b2680bd1d25d6fcfaa) Thanks [@tgfischer](https://github.com/tgfischer)! - Let admins read and update flaky detection settings through the API. Saving reschedules the flaky snapshot dispatch, so a new schedule applies without restarting the worker.

- [#301](https://github.com/open-visual-regression/open-visual-regression/pull/301) [`990c406`](https://github.com/open-visual-regression/open-visual-regression/commit/990c406d9b44c6c258fcc84b05d97497381306fe) Thanks [@tgfischer](https://github.com/tgfischer)! - Share the flaky detection settings schema and its defaults between the worker and the API. `cronPatternSchema` moves from `@ovr/queue` to `@ovr/api/contracts/jobs`.

- [#295](https://github.com/open-visual-regression/open-visual-regression/pull/295) [`756a5b3`](https://github.com/open-visual-regression/open-visual-regression/commit/756a5b38e9fee5c07525daf34227cca2c934842f) Thanks [@tgfischer](https://github.com/tgfischer)! - Accept a `flags` filter on `snapshots.list` and `snapshots.getAdjacent`, and list the flags present in a build with `snapshots.listFlags`.

## 0.2.5

### Patch Changes

- [#288](https://github.com/open-visual-regression/open-visual-regression/pull/288) [`1651aaf`](https://github.com/open-visual-regression/open-visual-regression/commit/1651aaf99b25db20472c486080bbc87b0b13588e) Thanks [@tgfischer](https://github.com/tgfischer)! - Report whether each snapshot is flaky.

## 0.2.4

### Patch Changes

- [#281](https://github.com/open-visual-regression/open-visual-regression/pull/281) [`e78e057`](https://github.com/open-visual-regression/open-visual-regression/commit/e78e057c045bdbbff81939d6508a558823579c9a) Thanks [@tgfischer](https://github.com/tgfischer)! - Enforce review rules on the server instead of only hiding buttons. Voting on a snapshot is refused once a newer build has landed on the branch or the snapshot failed, and approving or rejecting a whole build is also refused while it is running, canceled, or errored. Build and snapshot details now expose `isReviewable` so the UI shows the review buttons only when a vote would be accepted.

## 0.2.3

### Patch Changes

- [#249](https://github.com/open-visual-regression/open-visual-regression/pull/249) [`73f7fda`](https://github.com/open-visual-regression/open-visual-regression/commit/73f7fda61041627356c9ad7a183efb4007f47ac0) Thanks [@tgfischer](https://github.com/tgfischer)! - Add an endpoint that returns a project's baseline build: the latest successful build on its main branch.

- [#257](https://github.com/open-visual-regression/open-visual-regression/pull/257) [`4177ca9`](https://github.com/open-visual-regression/open-visual-regression/commit/4177ca9e0503839b9c40b34041ef9e981076edf4) Thanks [@tgfischer](https://github.com/tgfischer)! - Show a warning badge on snapshot cards when the story rendered with an uncaught error.

- [#252](https://github.com/open-visual-regression/open-visual-regression/pull/252) [`9e51c55`](https://github.com/open-visual-regression/open-visual-regression/commit/9e51c5526547457dd7519d79d7854fa99ee773ed) Thanks [@tgfischer](https://github.com/tgfischer)! - Add stable links to a project's baseline build and baseline Storybook.

## 0.2.2

### Patch Changes

- [#242](https://github.com/open-visual-regression/open-visual-regression/pull/242) [`aff53e1`](https://github.com/open-visual-regression/open-visual-regression/commit/aff53e1caa0235dd8c7283d0f8c6eef7cc2352a3) Thanks [@tgfischer](https://github.com/tgfischer)! - Add `upload storybook --only-affected` to capture only the stories a change can affect.

- [#241](https://github.com/open-visual-regression/open-visual-regression/pull/241) [`16d2294`](https://github.com/open-visual-regression/open-visual-regression/commit/16d22944b317faf70e5b54f256231c4f73816aee) Thanks [@tgfischer](https://github.com/tgfischer)! - Let an upload skip targets its changes can't affect. Skipped targets keep their baselines.

## 0.2.1

### Patch Changes

- [#224](https://github.com/open-visual-regression/open-visual-regression/pull/224) [`c07442d`](https://github.com/open-visual-regression/open-visual-regression/commit/c07442d355afa70ef5a81e9b35936ac5b9e3347f) Thanks [@tgfischer](https://github.com/tgfischer)! - Expose `snapshots.rebuild`, which re-captures the given snapshots of a build.

  Reviewers and admins can rebuild up to 100 snapshots of a build at a time.
  `snapshots.getOne` now reports `isRebuildable` so a caller can tell whether a
  snapshot can be rebuilt before asking.

## 0.2.0

### Minor Changes

- [#186](https://github.com/open-visual-regression/open-visual-regression/pull/186) [`4d82876`](https://github.com/open-visual-regression/open-visual-regression/commit/4d828762aa9e5a8e49345d58f2276d18f3467127) Thanks [@tgfischer](https://github.com/tgfischer)! - Let `builds.list` filter by commit SHA.

  Adds a `commitShas` filter alongside the existing `branches` and `authors`
  filters, so a caller that already knows a commit (an agent in a repo
  checkout, say) can look up its build directly instead of filtering client-side
  through a full branch listing.

- [#189](https://github.com/open-visual-regression/open-visual-regression/pull/189) [`bf346a2`](https://github.com/open-visual-regression/open-visual-regression/commit/bf346a26490a2b02589f94ce714dd8ac54cebf94) Thanks [@tgfischer](https://github.com/tgfischer)! - Show a skipped story on the build as `skipped`.

  A story with `parameters.ovr.skip` produced no snapshot at all, so it vanished
  from the build with nothing to say it had ever been there. It now gets one
  snapshot per story, in a new `skipped` status: nothing is captured, diffed, or
  queued for review, but the story is visible on the build, in the status filter,
  and in the build's snapshot counts.

  The diff-completion check ignores skipped snapshots, so they neither hold a
  build open nor get swept up when one is canceled or reaped.

## 0.1.1

### Patch Changes

- [#175](https://github.com/open-visual-regression/open-visual-regression/pull/175) [`dff0593`](https://github.com/open-visual-regression/open-visual-regression/commit/dff059342ca035643a693fb6a459a3d948a451ee) Thanks [@tgfischer](https://github.com/tgfischer)! - Only mark a snapshot errored when the story itself failed to render.

  An uncaught exception seen through Playwright's `pageerror` event was folded
  into `hasRenderError`, alongside the render and play failures Storybook reports
  over its own channel. A story that rendered correctly and then threw — an error
  a boundary already recovered from, or one raised from a timer after the story
  finished — was marked errored, skipped its diff, and failed its build, even
  though its screenshot was perfectly usable.

  `hasRenderError` now comes only from Storybook's render and play result. The
  `pageerror` signal is kept separately as `hasUncaughtPageError`, which leaves
  the snapshot diffable and raises a warning on it instead. A snapshot also
  records the reason it errored in `errorMessage`, so it names what went wrong
  rather than always reading "This snapshot failed to capture", and a build whose
  snapshots errored says so instead of reporting a failure to diff against a
  baseline.
