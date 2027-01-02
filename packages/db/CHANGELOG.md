# @ovr/db

## 0.4.32

### Patch Changes

- [#925](https://github.com/open-visual-regression/open-visual-regression/pull/925) [`3aa23e5`](https://github.com/open-visual-regression/open-visual-regression/commit/3aa23e52d71ba59bf2fde03bb7fdc76e6b34487b) Thanks [@tgfischer](https://github.com/tgfischer)! - Flaky detection also flags a snapshot on the main branch that looked different when it was retried, so one flake is enough.

- [#922](https://github.com/open-visual-regression/open-visual-regression/pull/922) [`111e5fc`](https://github.com/open-visual-regression/open-visual-regression/commit/111e5fcc249198b713d308348f5b7c53e8d36b39) Thanks [@tgfischer](https://github.com/tgfischer)! - Changed snapshots on pull requests can be taken a second time, so one that flaked doesn't need review. Set `OVR_SNAPSHOT_RETRY_MAX_PERCENT=10` on the worker to turn it on.

- [#924](https://github.com/open-visual-regression/open-visual-regression/pull/924) [`e058556`](https://github.com/open-visual-regression/open-visual-regression/commit/e0585561fc00ebb019e1ee8ba7fc64d0827915d2) Thanks [@tgfischer](https://github.com/tgfischer)! - With `OVR_SNAPSHOT_RETRY_MAX_PERCENT` set, changed snapshots on the main branch are taken a second time too, so one that flaked doesn't stay the baseline.

- [#923](https://github.com/open-visual-regression/open-visual-regression/pull/923) [`04ffe77`](https://github.com/open-visual-regression/open-visual-regression/commit/04ffe777ae5aa9df4306dab71c6dfcb42cef07e9) Thanks [@tgfischer](https://github.com/tgfischer)! - Snapshots that looked different when they were retried are flagged `flaky`.

- [#929](https://github.com/open-visual-regression/open-visual-regression/pull/929) [`0b8f8a1`](https://github.com/open-visual-regression/open-visual-regression/commit/0b8f8a16be6e3adfd2f15e8db38c7f818927bcd6) Thanks [@tgfischer](https://github.com/tgfischer)! - Reviewing a snapshot at the moment its build finishes no longer leaves the build stuck as processing until it's marked as failed.

## 0.4.31

### Patch Changes

- [#903](https://github.com/open-visual-regression/open-visual-regression/pull/903) [`a85429c`](https://github.com/open-visual-regression/open-visual-regression/commit/a85429c3198598662eeda4c34ea4b0fe18327050) Thanks [@tgfischer](https://github.com/tgfischer)! - The duration chart on the insights tab includes pull request builds, so it covers the same builds as the recent history card.

- [#902](https://github.com/open-visual-regression/open-visual-regression/pull/902) [`908b908`](https://github.com/open-visual-regression/open-visual-regression/commit/908b90891b652e072feaf4f75bdb02648d2b5272) Thanks [@tgfischer](https://github.com/tgfischer)! - The recent history card on the insights tab loads faster in projects with many builds.

## 0.4.30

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

## 0.4.29

### Patch Changes

- [#847](https://github.com/open-visual-regression/open-visual-regression/pull/847) [`fe9d5a6`](https://github.com/open-visual-regression/open-visual-regression/commit/fe9d5a680e97e854dad6b81177e62d6b3663bfd9) Thanks [@tgfischer](https://github.com/tgfischer)! - **view code** on the snapshot page opens the snapshot's code on GitHub. It shows for builds uploaded with this CLI version or newer, in projects with a git integration.

## 0.4.28

### Patch Changes

- [#842](https://github.com/open-visual-regression/open-visual-regression/pull/842) [`b80057c`](https://github.com/open-visual-regression/open-visual-regression/commit/b80057cb3c2926251ce8870cda854d7fe6b39b8c) Thanks [@tgfischer](https://github.com/tgfischer)! - New projects keep builds for 30 days by default instead of 90. Existing projects keep their current setting. Change **retention days** in a project's settings to keep builds longer.

- [#835](https://github.com/open-visual-regression/open-visual-regression/pull/835) [`64c9143`](https://github.com/open-visual-regression/open-visual-regression/commit/64c9143d633a073f1cf12682cd70ae0d9f6c7d3e) Thanks [@tgfischer](https://github.com/tgfischer)! - Builds no longer capture and list every snapshot twice when the worker restarts or loses its database connection while preparing them.

- [#834](https://github.com/open-visual-regression/open-visual-regression/pull/834) [`41b3c41`](https://github.com/open-visual-regression/open-visual-regression/commit/41b3c410ce850013de113e778ffdac9fbee24514) Thanks [@tgfischer](https://github.com/tgfischer)! - Builds with more than about 3,800 snapshots no longer fail before anything is captured.

- [#840](https://github.com/open-visual-regression/open-visual-regression/pull/840) [`feb6128`](https://github.com/open-visual-regression/open-visual-regression/commit/feb61280315f755d9bcbcfdb49e6fd76c6ebcab1) Thanks [@tgfischer](https://github.com/tgfischer)! - The overview page charts how long snapshots take each day, starting from this version. Upgrading runs a quick migration that adds two tables.

- [#838](https://github.com/open-visual-regression/open-visual-regression/pull/838) [`e49aa1d`](https://github.com/open-visual-regression/open-visual-regression/commit/e49aa1df964328946de1edf7ab4a963e7faf4ed0) Thanks [@tgfischer](https://github.com/tgfischer)! - The overview page lists the 25 slowest snapshots on main, with a small graph of their recent durations. Upgrading replaces an index on the snapshots table. Builds keep running while it does, but it can take a few minutes on large installs.

- [#833](https://github.com/open-visual-regression/open-visual-regression/pull/833) [`e0b1102`](https://github.com/open-visual-regression/open-visual-regression/commit/e0b1102f9df07c9bad3cdccb722e7bdf288f1336) Thanks [@tgfischer](https://github.com/tgfischer)! - Each snapshot now records how long it took. Upgrading runs a quick migration that adds a column to the snapshots table.

## 0.4.27

### Patch Changes

- [#825](https://github.com/open-visual-regression/open-visual-regression/pull/825) [`a549616`](https://github.com/open-visual-regression/open-visual-regression/commit/a5496168ebfac5c8ae7fb3f5925c0852e51db4f6) Thanks [@tgfischer](https://github.com/tgfischer)! - The users list shows people your identity provider deactivated as `deactivated`, so you can tell who no longer has access.

- [#803](https://github.com/open-visual-regression/open-visual-regression/pull/803) [`fc7dbac`](https://github.com/open-visual-regression/open-visual-regression/commit/fc7dbac9353d824104b9f0088ac015947e9f47a1) Thanks [@tgfischer](https://github.com/tgfischer)! - Upgrading deletes any git access token that was saved while 0.36 was being installed. Projects already post checks as the GitHub App, so nothing else changes.

- [#802](https://github.com/open-visual-regression/open-visual-regression/pull/802) [`df628d4`](https://github.com/open-visual-regression/open-visual-regression/commit/df628d4efe2b828163db01e1ca4c09e0ea4caae0) Thanks [@tgfischer](https://github.com/tgfischer)! - Upgrading drops the `job_settings` and `sso_provider` tables, which OVR no longer uses. No settings are lost.

- [#828](https://github.com/open-visual-regression/open-visual-regression/pull/828) [`22ea509`](https://github.com/open-visual-regression/open-visual-regression/commit/22ea509940b5aa08657fd17c144c95ab74c3051a) Thanks [@tgfischer](https://github.com/tgfischer)! - The overview page charts the builds published per hour over the past three days, broken down by status.

- [#829](https://github.com/open-visual-regression/open-visual-regression/pull/829) [`2ac09b3`](https://github.com/open-visual-regression/open-visual-regression/commit/2ac09b3f62814a9351bba1b870d938b0bc71e3d0) Thanks [@tgfischer](https://github.com/tgfischer)! - The overview page also charts the snapshots processed per hour over the past three days. It starts empty and fills in as builds finish after you upgrade.

- [#807](https://github.com/open-visual-regression/open-visual-regression/pull/807) [`1699a22`](https://github.com/open-visual-regression/open-visual-regression/commit/1699a220d59d272450c8670dd848c89efead3d55) Thanks [@tgfischer](https://github.com/tgfischer)! - Removing someone from OVR now ends their access. Before, they could stay signed in and sign back in.

- [#823](https://github.com/open-visual-regression/open-visual-regression/pull/823) [`f444432`](https://github.com/open-visual-regression/open-visual-regression/commit/f444432bbe005ec4e38fc749d086ae220007cade) Thanks [@tgfischer](https://github.com/tgfischer)! - A first SSO sign-in that fails while creating the account no longer leaves a user behind. Upgrading also adds the tables SCIM uses.

- [#811](https://github.com/open-visual-regression/open-visual-regression/pull/811) [`f14b41b`](https://github.com/open-visual-regression/open-visual-regression/commit/f14b41b8e8f29b9b33c2c7347947e75c952c195e) Thanks [@tgfischer](https://github.com/tgfischer)! - Signing in through SSO cancels pending invitations, so people who join that way no longer appear twice in the users list. Admins can also remove invitations while SSO is on.

## 0.4.26

### Patch Changes

- [#762](https://github.com/open-visual-regression/open-visual-regression/pull/762) [`1de5d7e`](https://github.com/open-visual-regression/open-visual-regression/commit/1de5d7e3a10596a84b4bd8ed8b138e7c0c2a65e4) Thanks [@tgfischer](https://github.com/tgfischer)! - Builds list and build pages mark a rebuild or CI re-run of the same commit with a "run 2", "run 3" badge, so its builds can be told apart. The builds API returns it as `runNumber`.

- [#766](https://github.com/open-visual-regression/open-visual-regression/pull/766) [`07870f6`](https://github.com/open-visual-regression/open-visual-regression/commit/07870f666ef6f72d00ef1826bddc152d3ca3e078) Thanks [@tgfischer](https://github.com/tgfischer)! - `ovr.config` groups diff settings under `diff`: `diff.threshold` replaces the deprecated `diffThreshold`, which still works with a warning, and `diff.highlight` replaces the organization's diff highlight for a build.

- [#767](https://github.com/open-visual-regression/open-visual-regression/pull/767) [`db1a99d`](https://github.com/open-visual-regression/open-visual-regression/commit/db1a99d0571ee22f5e053a711f283ccff06fc2f9) Thanks [@tgfischer](https://github.com/tgfischer)! - The organization's diff highlight setting under **Settings → Builds** is removed. Diff images now default to smart, which outlines each element that changed. To keep marking every changed pixel, set `diff: { highlight: "exact" }` in `ovr.config`, or `parameters.ovr.diff.highlight` on a story.

- [#765](https://github.com/open-visual-regression/open-visual-regression/pull/765) [`7d72993`](https://github.com/open-visual-regression/open-visual-regression/commit/7d72993f0961959160f15a742ec8d0d4bc4c554b) Thanks [@tgfischer](https://github.com/tgfischer)! - Stories can set `parameters.ovr.diff.highlight` to `"exact"` or `"smart"` to replace the organization's diff highlight. `parameters.ovr.diff.threshold` replaces the deprecated `diffThreshold`, which still works.

## 0.4.25

### Patch Changes

- [#758](https://github.com/open-visual-regression/open-visual-regression/pull/758) [`08ec634`](https://github.com/open-visual-regression/open-visual-regression/commit/08ec634ccf203139af21146b56431a1a2960ab60) Thanks [@tgfischer](https://github.com/tgfischer)! - The combined `Open Visual Regression` check on GitHub shows a table of the commit's latest build for each project, with its status, snapshot counts, and a link to the build.

## 0.4.24

### Patch Changes

- [#750](https://github.com/open-visual-regression/open-visual-regression/pull/750) [`9dd35df`](https://github.com/open-visual-regression/open-visual-regression/commit/9dd35df7a567610121a077732036e1e990debc0c) Thanks [@tgfischer](https://github.com/tgfischer)! - The builds branch filter lists the project's default branch first. On the all-builds page, every project's default branch comes first.

- [#741](https://github.com/open-visual-regression/open-visual-regression/pull/741) [`c963c22`](https://github.com/open-visual-regression/open-visual-regression/commit/c963c2283785585c1c09d2a6d624038c329e8966) Thanks [@tgfischer](https://github.com/tgfischer)! - A canceled build's check on GitHub is skipped instead of failed, so it no longer blocks merging. A combined check shows skipped when a build was canceled and the rest passed.

- [#749](https://github.com/open-visual-regression/open-visual-regression/pull/749) [`f6b781d`](https://github.com/open-visual-regression/open-visual-regression/commit/f6b781db562a75c48db4769b1fda33c122edc135) Thanks [@tgfischer](https://github.com/tgfischer)! - Typing a branch or author's full name in the builds filter lists it first, so it no longer goes missing when many other names contain it.

- [#739](https://github.com/open-visual-regression/open-visual-regression/pull/739) [`6e0ed81`](https://github.com/open-visual-regression/open-visual-regression/commit/6e0ed8103277260a1d59e3e55ac4562ca52da003) Thanks [@tgfischer](https://github.com/tgfischer)! - **Breaking:** git integrations post GitHub checks, under the same names as the old commit statuses, as the deployment's GitHub App. Access tokens are no longer supported, and stored tokens are deleted.
  - Set up a [GitHub App](https://docs.openvisualregression.com/self-hosting/github-app) with the **Checks: Read and write** permission, and install it on your repositories.
  - If branch protection requires OVR's check from a specific source, change it to the App.
  - Once the upgrade has finished, remove `OVR_GIT_TOKEN_ENCRYPTION_KEY` and `auth.gitTokenEncryptionKey`.

- [#734](https://github.com/open-visual-regression/open-visual-regression/pull/734) [`2f7dce8`](https://github.com/open-visual-regression/open-visual-regression/commit/2f7dce800370e01bca8da8beef143fae4e28ea44) Thanks [@tgfischer](https://github.com/tgfischer)! - Snapshots with no baseline to compare against are flagged `new`, so you can filter a build's snapshots to them in the app or with `ovr snapshots list --flag new`.

- [#753](https://github.com/open-visual-regression/open-visual-regression/pull/753) [`28ee9c4`](https://github.com/open-visual-regression/open-visual-regression/commit/28ee9c4e77d20ecc2aaf50c0fc4ad263f09406ea) Thanks [@tgfischer](https://github.com/tgfischer)! - The project filter on the builds and snapshots pages has a search field that finds any project in the organization by name, including ones beyond the first 100 it lists.

- [#732](https://github.com/open-visual-regression/open-visual-regression/pull/732) [`e44e868`](https://github.com/open-visual-regression/open-visual-regression/commit/e44e868d69904e015ca74696028d9a6b9b11f1c8) Thanks [@tgfischer](https://github.com/tgfischer)! - Set `reducedMotion: true` in `ovr.config` or a story's `parameters.ovr` to capture with `prefers-reduced-motion: reduce`, so components that honor it no longer differ between captures because of their animations.

- [#745](https://github.com/open-visual-regression/open-visual-regression/pull/745) [`03dcfa1`](https://github.com/open-visual-regression/open-visual-regression/commit/03dcfa1ac0b46df7afa82c25b39972b00fa8e415) Thanks [@tgfischer](https://github.com/tgfischer)! - The users page loads more users as you scroll, so organizations with more than 50 users and invitations no longer have everyone after the first 50 missing.

## 0.4.23

### Patch Changes

- [#718](https://github.com/open-visual-regression/open-visual-regression/pull/718) [`f8140cb`](https://github.com/open-visual-regression/open-visual-regression/commit/f8140cb8a52fffe2e6650cdeacaf0af618bccc15) Thanks [@tgfischer](https://github.com/tgfischer)! - Changing `deviceScaleFactor` no longer marks every snapshot as changed. Snapshots are compared against baselines taken at another scale at the lower of the two scales, so only real changes are highlighted.

- [#719](https://github.com/open-visual-regression/open-visual-regression/pull/719) [`23333d5`](https://github.com/open-visual-regression/open-visual-regression/commit/23333d503492146439b65d4f34551266f36ac959) Thanks [@tgfischer](https://github.com/tgfischer)! - Upgrading runs a migration that adds `image_width` and `image_height` columns to snapshots. Existing rows start empty.

- [#721](https://github.com/open-visual-regression/open-visual-regression/pull/721) [`ba9518f`](https://github.com/open-visual-regression/open-visual-regression/commit/ba9518f1f615e2b61be323d074ff5bbf00c2fe9b) Thanks [@tgfischer](https://github.com/tgfischer)! - Snapshots on iPhone and iPad no longer appear shrunk after moving to the next or previous snapshot. The snapshot API also returns each image's pixel `imageWidth` and `imageHeight`.

## 0.4.22

### Patch Changes

- [#708](https://github.com/open-visual-regression/open-visual-regression/pull/708) [`6ee8ad0`](https://github.com/open-visual-regression/open-visual-regression/commit/6ee8ad0754a39979560a7deaf1dd0c5c4aeec400) Thanks [@tgfischer](https://github.com/tgfischer)! - Upgrading runs a migration that adds a `device_scale_factor` column to snapshots and build settings. Existing rows get `1`.

## 0.4.21

### Patch Changes

- [#693](https://github.com/open-visual-regression/open-visual-regression/pull/693) [`17f0aef`](https://github.com/open-visual-regression/open-visual-regression/commit/17f0aefcf5ea5f2c8293e0e8624b81b8ec7adfe2) Thanks [@tgfischer](https://github.com/tgfischer)! - Flaky detection remembers each flaky screenshot's most recent change. This adds a migration, and screenshots that are already flagged pick it up on the next detection run.

## 0.4.20

### Patch Changes

- [#649](https://github.com/open-visual-regression/open-visual-regression/pull/649) [`33ba91d`](https://github.com/open-visual-regression/open-visual-regression/commit/33ba91d443e421b162cf935ca13b0581b6a27282) Thanks [@tgfischer](https://github.com/tgfischer)! - Upgrading adds a table, a column on projects and builds, and an index on each build's commit, in preparation for one combined status check per commit. The index builds without blocking uploads.

## 0.4.19

### Patch Changes

- [#671](https://github.com/open-visual-regression/open-visual-regression/pull/671) [`2bc1a67`](https://github.com/open-visual-regression/open-visual-regression/commit/2bc1a6736b7c5f527504b63bbaaa5a042ab04331) Thanks [@tgfischer](https://github.com/tgfischer)! - Web and worker no longer crash when the database closes a connection that is in use. The request or job fails, and the next one gets a working connection.

- [#673](https://github.com/open-visual-regression/open-visual-regression/pull/673) [`d408f09`](https://github.com/open-visual-regression/open-visual-regression/commit/d408f09f15e0bc37f2a8e75a9c26ebd4b3601647) Thanks [@tgfischer](https://github.com/tgfischer)! - Database queries time out after 60 seconds by default, so web and worker recover from a database outage. `DATABASE_*` variables change the timeouts and pool size; `0` turns a timeout off.

- [#672](https://github.com/open-visual-regression/open-visual-regression/pull/672) [`37bcf39`](https://github.com/open-visual-regression/open-visual-regression/commit/37bcf39fc265fe860ae89899551668277226ba5c) Thanks [@tgfischer](https://github.com/tgfischer)! - Migrations no longer fail when `DATABASE_URL` sets `statement_timeout`, `query_timeout` or `options=-c statement_timeout=…`, so a long migration such as building an index can finish.

- [#676](https://github.com/open-visual-regression/open-visual-regression/pull/676) [`161e8f4`](https://github.com/open-visual-regression/open-visual-regression/commit/161e8f42450600a6069b4f887a812f84987b0657) Thanks [@tgfischer](https://github.com/tgfischer)! - Projects can turn off **reload page between screenshots** in their settings to capture about a third faster, at the risk of one story's state changing the next story's snapshot.

- [#680](https://github.com/open-visual-regression/open-visual-regression/pull/680) [`d54cd62`](https://github.com/open-visual-regression/open-visual-regression/commit/d54cd62dd192f0c8584770c6a5cf2ba1d90232f5) Thanks [@tgfischer](https://github.com/tgfischer)! - The web app opens one database connection pool per process instead of three, so `DATABASE_POOL_MAX` caps the whole process and the `ovr_db_pool_*` metrics show the pool that serves requests.

## 0.4.18

### Patch Changes

- [#661](https://github.com/open-visual-regression/open-visual-regression/pull/661) [`dd4a79e`](https://github.com/open-visual-regression/open-visual-regression/commit/dd4a79e4eb84ee145f5bd9dfd5d0d09f997ad895) Thanks [@tgfischer](https://github.com/tgfischer)! - Admins can create organization API keys under **Settings → Organization**. One key uploads to any project, so CI needs one secret. Name the project with `project` in `ovr.config` or `--project`.

## 0.4.17

### Patch Changes

- [#630](https://github.com/open-visual-regression/open-visual-regression/pull/630) [`47f2f1b`](https://github.com/open-visual-regression/open-visual-regression/commit/47f2f1bf7558f1837c52532e003621b655eee932) Thanks [@tgfischer](https://github.com/tgfischer)! - Deleting a user no longer deletes the builds uploaded with their API keys or the baselines they approved, and those API keys keep uploading instead of failing.

- [#631](https://github.com/open-visual-regression/open-visual-regression/pull/631) [`80b9953`](https://github.com/open-visual-regression/open-visual-regression/commit/80b99539bf56c05bda76e7efd44bcbd7beac19c3) Thanks [@tgfischer](https://github.com/tgfischer)! - Upgrading adds a column to the builds table, in preparation for uploading builds from CI without an API key. The migration doesn't rewrite existing rows.

## 0.4.16

### Patch Changes

- [#638](https://github.com/open-visual-regression/open-visual-regression/pull/638) [`95ba77d`](https://github.com/open-visual-regression/open-visual-regression/commit/95ba77d4920f66731b01f7fdb9c25a13cd44b6d7) Thanks [@tgfischer](https://github.com/tgfischer)! - Admins can show a banner above the navigation bar to everyone who's signed in, with inline links like `[#ops](https://...)`, under **Settings → Organization**.

- [#642](https://github.com/open-visual-regression/open-visual-regression/pull/642) [`af99b1b`](https://github.com/open-visual-regression/open-visual-regression/commit/af99b1bc38821be0724272761d8e895a174ab0cf) Thanks [@tgfischer](https://github.com/tgfischer)! - **smart (beta)** diffs outline each element that changed, using a layout captures now store beside each screenshot. Set `OVR_DIFF_ENGINE=image` to keep the previous smart highlight.

- [#623](https://github.com/open-visual-regression/open-visual-regression/pull/623) [`a422f44`](https://github.com/open-visual-regression/open-visual-regression/commit/a422f44c0f1627539381040d76bb550dd34f4a09) Thanks [@tgfischer](https://github.com/tgfischer)! - Diffs tint removed or changed content red on the baseline and added or changed content green on the new snapshot, so moved content and changed spacing read like a code diff. Diffs from before the upgrade keep one overlay.

- [#629](https://github.com/open-visual-regression/open-visual-regression/pull/629) [`3e11bb0`](https://github.com/open-visual-regression/open-visual-regression/commit/3e11bb01c2fdfd2b067e273a23c8322a78e65dd4) Thanks [@tgfischer](https://github.com/tgfischer)! - Deleting a user no longer deletes the projects they created, along with every build in them. The projects stay, with no creator.

## 0.4.15

### Patch Changes

- [#589](https://github.com/open-visual-regression/open-visual-regression/pull/589) [`3afcaea`](https://github.com/open-visual-regression/open-visual-regression/commit/3afcaeaad55b57de120525e896376edf6fdba27a) Thanks [@tgfischer](https://github.com/tgfischer)! - Admins can choose how diff images highlight changes under **Settings → Builds**. Pick **exact** to highlight every changed pixel, as before.

- [#609](https://github.com/open-visual-regression/open-visual-regression/pull/609) [`a595146`](https://github.com/open-visual-regression/open-visual-regression/commit/a5951469d4cba901ffe86b3ba663c242c9d51ee4) Thanks [@tgfischer](https://github.com/tgfischer)! - Checking whether a build has finished, and loading the build and snapshot pages, no longer scan every diff ever recorded, so the web UI stays responsive while many workers run large builds.

- [#613](https://github.com/open-visual-regression/open-visual-regression/pull/613) [`1ba9b95`](https://github.com/open-visual-regression/open-visual-regression/commit/1ba9b95574a1e7c562f9a1ba9f83ac4f43bf08e7) Thanks [@tgfischer](https://github.com/tgfischer)! - A migration copies the flaky detection settings and their last run time from `job_settings` into new `settings` and `job_state` tables. The settings stay as they were, and `job_settings` is dropped in a later release.

## 0.4.14

### Patch Changes

- Updated dependencies [[`2ae3015`](https://github.com/open-visual-regression/open-visual-regression/commit/2ae3015eebfe913bcfe8cbdb8e3ee150032e9486)]:
  - @ovr/logger@0.1.1

## 0.4.13

### Patch Changes

- [#581](https://github.com/open-visual-regression/open-visual-regression/pull/581) [`80bab2d`](https://github.com/open-visual-regression/open-visual-regression/commit/80bab2d587d816b11e9d15c080c1ffc815cf5c78) Thanks [@tgfischer](https://github.com/tgfischer)! - `ovr upload storybook` takes `--pull-request <number>`, and `ovr builds detail` shows the build's pull request.

## 0.4.12

### Patch Changes

- [#535](https://github.com/open-visual-regression/open-visual-regression/pull/535) [`f2cdf08`](https://github.com/open-visual-regression/open-visual-regression/commit/f2cdf089f02bb377005b06d6780c0db7ec97e9ad) Thanks [@tgfischer](https://github.com/tgfischer)! - Personal access tokens can be allowed to cancel and rebuild builds and snapshots. Pick the permission when creating the token; existing tokens stay read-only.

- [#528](https://github.com/open-visual-regression/open-visual-regression/pull/528) [`4b4760a`](https://github.com/open-visual-regression/open-visual-regression/commit/4b4760aeed815484daae115685e30d7ed128f297) Thanks [@tgfischer](https://github.com/tgfischer)! - Filtering the snapshots page by `current` and a flag no longer hangs on large databases, since the query now starts from current baselines instead of every build's history.

- [#529](https://github.com/open-visual-regression/open-visual-regression/pull/529) [`54bc735`](https://github.com/open-visual-regression/open-visual-regression/commit/54bc735e56c108919283cd3c90897c65010a64a0) Thanks [@tgfischer](https://github.com/tgfischer)! - The snapshots page shows each project's current baselines, instead of its latest main build with snapshots still in review or in flight. The status and baseline filters are gone from it.

## 0.4.11

### Patch Changes

- [#518](https://github.com/open-visual-regression/open-visual-regression/pull/518) [`a5de392`](https://github.com/open-visual-regression/open-visual-regression/commit/a5de392712d79a710a8cb0620ee083e9fa4705f4) Thanks [@tgfischer](https://github.com/tgfischer)! - Skipped snapshots show the baseline they keep in snapshot grids instead of "no preview". Upgrading adds a column and index to snapshots; snapshots skipped earlier are unchanged.

## 0.4.10

### Patch Changes

- [#503](https://github.com/open-visual-regression/open-visual-regression/pull/503) [`262896c`](https://github.com/open-visual-regression/open-visual-regression/commit/262896c9d13281d663b35043d978cf28d3577d20) Thanks [@tgfischer](https://github.com/tgfischer)! - New metrics show how long builds of each size wait to start capturing, where capture time goes, and how busy capture workers are. See the metrics docs for the full list.

- [#510](https://github.com/open-visual-regression/open-visual-regression/pull/510) [`d1e0df9`](https://github.com/open-visual-regression/open-visual-regression/commit/d1e0df997134d11a400af9b19ef73e5dcfdb9946) Thanks [@tgfischer](https://github.com/tgfischer)! - Upgrading runs a migration that records how each project's git integration authenticates, ahead of GitHub App support. Existing token integrations keep working unchanged.

- [#512](https://github.com/open-visual-regression/open-visual-regression/pull/512) [`00c28b4`](https://github.com/open-visual-regression/open-visual-regression/commit/00c28b42590817756c2fd1ccc742a57abd62f22e) Thanks [@tgfischer](https://github.com/tgfischer)! - Projects can publish commit statuses as a GitHub App instead of with a personal token. When the deployment has an App configured, choose "github app" under the project's git integration settings.

- [#502](https://github.com/open-visual-regression/open-visual-regression/pull/502) [`35a89cd`](https://github.com/open-visual-regression/open-visual-regression/commit/35a89cdeba96008d143a4a745e614e25170fa017) Thanks [@tgfischer](https://github.com/tgfischer)! - The snapshots page loads quickly again on large databases, instead of scanning every snapshot. Upgrading adds two small indexes on in-flight snapshots and pending diffs.

## 0.4.9

### Patch Changes

- [#498](https://github.com/open-visual-regression/open-visual-regression/pull/498) [`1ce7c07`](https://github.com/open-visual-regression/open-visual-regression/commit/1ce7c073cc1af4371be0cc4529f7a17a4ab29487) Thanks [@tgfischer](https://github.com/tgfischer)! - The snapshots page no longer repeats snapshots once per build. It shows each project's latest main build, or in-flight snapshots on any build when filtered to queued or processing.

## 0.4.8

### Patch Changes

- [#490](https://github.com/open-visual-regression/open-visual-regression/pull/490) [`f487ace`](https://github.com/open-visual-regression/open-visual-regression/commit/f487acea37219c51971d0e7e1c49105010f8fbbf) Thanks [@tgfischer](https://github.com/tgfischer)! - Adds a table for the baselines main changes and a merge-base column on builds, in preparation for comparing branches against main as it was when they were cut. The upgrade builds the new index without blocking the running app.

- [#479](https://github.com/open-visual-regression/open-visual-regression/pull/479) [`74b77e8`](https://github.com/open-visual-regression/open-visual-regression/commit/74b77e87cef549db2931d5eb2253a54c74d9e003) Thanks [@tgfischer](https://github.com/tgfischer)! - `snapshots.listStatuses`, `listBrowsers`, `listViewports` and `listFlags` return the options across every build when no `buildId` is given.

- [#478](https://github.com/open-visual-regression/open-visual-regression/pull/478) [`86af061`](https://github.com/open-visual-regression/open-visual-regression/commit/86af0617a3af2c134c8f3942800c139e12649455) Thanks [@tgfischer](https://github.com/tgfischer)! - `snapshots.list` lists every build's snapshots when no `buildId` is given, sorted by status or alphabetically, with each snapshot's build and project. Upgrading adds an index on snapshots without locking the table.

- [#480](https://github.com/open-visual-regression/open-visual-regression/pull/480) [`ae2504c`](https://github.com/open-visual-regression/open-visual-regression/commit/ae2504ccd335bdb4e213982749565e89baf4d2a9) Thanks [@tgfischer](https://github.com/tgfischer)! - `snapshots.list` filters by `projectIds`, and `baseline: true` keeps only snapshots that are their project's current baseline.

- [#489](https://github.com/open-visual-regression/open-visual-regression/pull/489) [`4972a24`](https://github.com/open-visual-regression/open-visual-regression/commit/4972a24b5ad6dfd46eb2d1cf9f9464f61c1bbf5c) Thanks [@tgfischer](https://github.com/tgfischer)! - Metrics, alerts, and dashboard panels cover object storage: request failures and latency, deleted files, and files of purged builds or projects left in storage.

## 0.4.7

### Patch Changes

- [#473](https://github.com/open-visual-regression/open-visual-regression/pull/473) [`4e4e7a3`](https://github.com/open-visual-regression/open-visual-regression/commit/4e4e7a3928396d4d56b6e339dcacd1901f673a7b) Thanks [@tgfischer](https://github.com/tgfischer)! - Updates Next.js, Better Auth, and other dependencies to fix security advisories. A migration makes the `account.issuer` column, which Better Auth no longer uses, nullable.

- [#475](https://github.com/open-visual-regression/open-visual-regression/pull/475) [`f297ce1`](https://github.com/open-visual-regression/open-visual-regression/commit/f297ce19aad59bf2b9e90d89bdf844c0bc4be039) Thanks [@tgfischer](https://github.com/tgfischer)! - You can now rebuild a snapshot as soon as it has been captured and compared, even while the rest of its build is still running. Before, the rebuild button stayed hidden until the whole build finished.

- [#476](https://github.com/open-visual-regression/open-visual-regression/pull/476) [`9caa71f`](https://github.com/open-visual-regression/open-visual-regression/commit/9caa71f69f9f64d008ae71f12ee80650c01cc7ce) Thanks [@tgfischer](https://github.com/tgfischer)! - Stories with a canvas, video, iframe, or shadow DOM are retaken until two screenshots match, so animating charts no longer flake. Set `screenshotStability` in `ovr.config.ts` or `parameters.ovr` to change it.

## 0.4.6

### Patch Changes

- [#454](https://github.com/open-visual-regression/open-visual-regression/pull/454) [`7a73f92`](https://github.com/open-visual-regression/open-visual-regression/commit/7a73f92fcdbd28af33cb9b8b0b96b3bc66f9be70) Thanks [@tgfischer](https://github.com/tgfischer)! - External hosts aren't blocked by default. Set `blockExternalRequests` in `ovr.config.ts` to block them, either all (`true`) or all but some (`{ allow: ["images.example.com"] }`), and override it for one story with `parameters.ovr.blockExternalRequests`. Stories that load images or fonts from another host may change once, since those now load.

## 0.4.5

### Patch Changes

- [#428](https://github.com/open-visual-regression/open-visual-regression/pull/428) [`79276f2`](https://github.com/open-visual-regression/open-visual-regression/commit/79276f236ad32d79fab0b5ad9494697490b2d562) Thanks [@tgfischer](https://github.com/tgfischer)! - Stop failing builds with "Build timed out" while they are still waiting in the queue.

## 0.4.4

### Patch Changes

- [#417](https://github.com/open-visual-regression/open-visual-regression/pull/417) [`26e384d`](https://github.com/open-visual-regression/open-visual-regression/commit/26e384dce69f59d73896bf27bb95860329bab761) Thanks [@tgfischer](https://github.com/tgfischer)! - The daily retention purge is gentler on small databases. It deletes expired builds in small batches with a pause between them, stops after a per-project time budget, runs one project at a time across all workers, and logs a summary for each project. Tune it with `OVR_PURGE_CONCURRENCY`, `OVR_PURGE_BATCH_SIZE`, `OVR_PURGE_BATCH_PAUSE_MS` and `OVR_PURGE_TIME_BUDGET_MS`, or `worker.purge.*` in the Helm chart.

## 0.4.3

### Patch Changes

- [#415](https://github.com/open-visual-regression/open-visual-regression/pull/415) [`1784c87`](https://github.com/open-visual-regression/open-visual-regression/commit/1784c87b7a55ef8b685122595695f2584b4cf448) Thanks [@tgfischer](https://github.com/tgfischer)! - Pull request builds now show the same flaky snapshots as main-branch builds. `flags[].matchesEarlierVariant` is deprecated and always false.

- [#413](https://github.com/open-visual-regression/open-visual-regression/pull/413) [`a269a15`](https://github.com/open-visual-regression/open-visual-regression/commit/a269a15f46915c5d027387a7f97583d8f0bc45ee) Thanks [@tgfischer](https://github.com/tgfischer)! - Capture and diff workers no longer spend time on builds that have already errored or been canceled. A queued capture group for such a build finishes without downloading the Storybook bundle or launching a browser, snapshots the build reaper already errored are no longer captured, and reaping a build now removes its waiting capture and diff jobs from the queue. Snapshots the reaper errors now get an errored diff, so retrying some of them lets the build settle instead of waiting to be reaped again.

## 0.4.2

### Patch Changes

- [#357](https://github.com/open-visual-regression/open-visual-regression/pull/357) [`6f32f54`](https://github.com/open-visual-regression/open-visual-regression/commit/6f32f54c5d60542e3c25fbdc6f6feb98a26373d9) Thanks [@tgfischer](https://github.com/tgfischer)! - Stop a database migration from stalling the running app while it waits for a table lock. A migration now gives up on a lock after 5 seconds and retries, instead of waiting indefinitely while every other query on that table queues behind it.

- [#356](https://github.com/open-visual-regression/open-visual-regression/pull/356) [`ecf4162`](https://github.com/open-visual-regression/open-visual-regression/commit/ecf41625621ccb55b5953932a21058264af44c08) Thanks [@tgfischer](https://github.com/tgfischer)! - Apply each database migration in its own transaction instead of all pending migrations in one, so upgrading across several releases no longer deadlocks with the running web and worker pods. Only one migrator runs at a time.

## 0.4.1

### Patch Changes

- [#348](https://github.com/open-visual-regression/open-visual-regression/pull/348) [`0d851dc`](https://github.com/open-visual-regression/open-visual-regression/commit/0d851dc7ef40b62a768fde90552fc8bfec95b58f) Thanks [@tgfischer](https://github.com/tgfischer)! - Check whether a build has finished processing with a single query instead of loading every snapshot after each diff.

## 0.4.0

### Minor Changes

- [#339](https://github.com/open-visual-regression/open-visual-regression/pull/339) [`dd78378`](https://github.com/open-visual-regression/open-visual-regression/commit/dd78378a08d5225a897ba1c8124bc0f8252f913b) Thanks [@tgfischer](https://github.com/tgfischer)! - Add `ovr snapshots history` to show a snapshot's screenshot across recent builds.

## 0.3.0

### Minor Changes

- [#307](https://github.com/open-visual-regression/open-visual-regression/pull/307) [`1a46b57`](https://github.com/open-visual-regression/open-visual-regression/commit/1a46b5760e151026056a0f7b5162b8991e97806c) Thanks [@tgfischer](https://github.com/tgfischer)! - Show when flaky detection last ran and add a "run now" button to the jobs page. Running saves any unsaved changes first, so it runs with the settings on screen. The button is disabled with a spinner while a run is in progress, and the page refreshes until the run finishes. Starting a run is refused when flaky detection is disabled or already running.

## 0.2.8

### Patch Changes

- [#300](https://github.com/open-visual-regression/open-visual-regression/pull/300) [`c1f0578`](https://github.com/open-visual-regression/open-visual-regression/commit/c1f0578966bd70195900367943cc9db9511b2789) Thanks [@tgfischer](https://github.com/tgfischer)! - Store settings for background jobs so they can be configured from the app.

- [#294](https://github.com/open-visual-regression/open-visual-regression/pull/294) [`43e1f76`](https://github.com/open-visual-regression/open-visual-regression/commit/43e1f763904fd2d3b7f807205faad089a8db9db9) Thanks [@tgfischer](https://github.com/tgfischer)! - Filter a build's snapshots by whether they are flaky or have warnings.

## 0.2.7

### Patch Changes

- [#290](https://github.com/open-visual-regression/open-visual-regression/pull/290) [`925dfb7`](https://github.com/open-visual-regression/open-visual-regression/commit/925dfb762442ab2fc021edf33bfdd087a2246785) Thanks [@tgfischer](https://github.com/tgfischer)! - Mark a feature-branch snapshot as flaky when its change matches a look the story already had on main.

- [#287](https://github.com/open-visual-regression/open-visual-regression/pull/287) [`2188523`](https://github.com/open-visual-regression/open-visual-regression/commit/21885235b03d37d3bb2c8cca94cecf7d570cbd91) Thanks [@tgfischer](https://github.com/tgfischer)! - Check stories for flakiness on a schedule. Turn it on with `OVR_FLAKY_DETECTION_ENABLED`, or `worker.flakyDetection.enabled` in the Helm chart, and set how often it runs with `OVR_FLAKY_DETECTION_CRON`.

- [#288](https://github.com/open-visual-regression/open-visual-regression/pull/288) [`1651aaf`](https://github.com/open-visual-regression/open-visual-regression/commit/1651aaf99b25db20472c486080bbc87b0b13588e) Thanks [@tgfischer](https://github.com/tgfischer)! - Report whether each snapshot is flaky.

- [#286](https://github.com/open-visual-regression/open-visual-regression/pull/286) [`f5744e5`](https://github.com/open-visual-regression/open-visual-regression/commit/f5744e59bd6663553adf517b4efc5ee985ad32bb) Thanks [@tgfischer](https://github.com/tgfischer)! - Identify stories whose screenshots keep changing between main-branch builds.

- [#282](https://github.com/open-visual-regression/open-visual-regression/pull/282) [`85ebeca`](https://github.com/open-visual-regression/open-visual-regression/commit/85ebeca9697afe1ce475cb4b25d8012efa70409c) Thanks [@tgfischer](https://github.com/tgfischer)! - Fix a newer baseline being replaced by an older main-branch build that finished later.

- [#283](https://github.com/open-visual-regression/open-visual-regression/pull/283) [`4c3d8c6`](https://github.com/open-visual-regression/open-visual-regression/commit/4c3d8c6b7143869b1f8d7ece13feaa1acae558ad) Thanks [@tgfischer](https://github.com/tgfischer)! - Record a fingerprint of each captured screenshot.

- [#285](https://github.com/open-visual-regression/open-visual-regression/pull/285) [`65c8f48`](https://github.com/open-visual-regression/open-visual-regression/commit/65c8f4824fe4cf4642fd3ad8b261d30ded2a6a68) Thanks [@tgfischer](https://github.com/tgfischer)! - Keep track of the distinct looks each story has had on the main branch.

## 0.2.6

### Patch Changes

- [#262](https://github.com/open-visual-regression/open-visual-regression/pull/262) [`4ecd06f`](https://github.com/open-visual-regression/open-visual-regression/commit/4ecd06f3927efe6b17865e6d877e7f5692164238) Thanks [@tgfischer](https://github.com/tgfischer)! - Fix a finished build occasionally getting every snapshot twice and going back to processing when its extract job ran again, for example after the worker restarted mid-extract.

## 0.2.5

### Patch Changes

- [#257](https://github.com/open-visual-regression/open-visual-regression/pull/257) [`4177ca9`](https://github.com/open-visual-regression/open-visual-regression/commit/4177ca9e0503839b9c40b34041ef9e981076edf4) Thanks [@tgfischer](https://github.com/tgfischer)! - Show a warning badge on snapshot cards when the story rendered with an uncaught error.

## 0.2.4

### Patch Changes

- [#241](https://github.com/open-visual-regression/open-visual-regression/pull/241) [`16d2294`](https://github.com/open-visual-regression/open-visual-regression/commit/16d22944b317faf70e5b54f256231c4f73816aee) Thanks [@tgfischer](https://github.com/tgfischer)! - Let an upload skip targets its changes can't affect. Skipped targets keep their baselines.

## 0.2.3

### Patch Changes

- [#236](https://github.com/open-visual-regression/open-visual-regression/pull/236) [`9edbf39`](https://github.com/open-visual-regression/open-visual-regression/commit/9edbf39d9dc6b56d1529668611c54d557067bbe8) Thanks [@tgfischer](https://github.com/tgfischer)! - Index `snapshot_logs.snapshot_id` to speed up loading the snapshot page.

## 0.2.2

### Patch Changes

- [#223](https://github.com/open-visual-regression/open-visual-regression/pull/223) [`9ba80f1`](https://github.com/open-visual-regression/open-visual-regression/commit/9ba80f10bf007bd5741f58ca1c5282f88b4e92b6) Thanks [@tgfischer](https://github.com/tgfischer)! - Add `rebuildSnapshots`, which re-captures individual snapshots of a settled
  build in place.

  Each snapshot is requeued and its previous capture, logs, diff and review
  votes are discarded, the build returns to `processing`, and the capture
  groups the snapshots belong to are queued again. A rebuild is refused while
  the build is still running, once it has been canceled, once a newer build
  has landed on the branch (its baseline stands), and for stories the build
  was told to skip.

- [#222](https://github.com/open-visual-regression/open-visual-regression/pull/222) [`2273afc`](https://github.com/open-visual-regression/open-visual-regression/commit/2273afc3e92f607a538bb5ca7c7f931495b476d1) Thanks [@tgfischer](https://github.com/tgfischer)! - Scope a snapshot's screenshot to the capture attempt that produced it.

  Snapshots now record a capture attempt, and each attempt uploads to its own
  path. Re-capturing a snapshot no longer overwrites the image an earlier attempt
  uploaded, which the presigned-URL cache would otherwise keep serving.

## 0.2.1

### Patch Changes

- [#191](https://github.com/open-visual-regression/open-visual-regression/pull/191) [`270db0e`](https://github.com/open-visual-regression/open-visual-regression/commit/270db0e0d44f4b62716df326198c6366b71ee3b3) Thanks [@tgfischer](https://github.com/tgfischer)! - Return a build's snapshots in a stable order.

  `snapshots.findByBuild` had no `ORDER BY`, so Postgres was free to return a
  build's rows in any order. Capture groups are chunked straight out of that
  list, so which snapshots shared a warm browser — and in what sequence — could
  change between runs of the same build. Stories that load images or make
  network requests captured differently depending on whether they landed on a
  cold or an already-warm page, which showed up as snapshots flipping between
  loaded and unloaded content.

  Snapshots now come back ordered by story, browser, and viewport, which also
  puts a story's viewports next to each other in the same capture group.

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

- [#181](https://github.com/open-visual-regression/open-visual-regression/pull/181) [`37027a0`](https://github.com/open-visual-regression/open-visual-regression/commit/37027a0d7d3df3b87d11a7e47bedac2498838f39) Thanks [@tgfischer](https://github.com/tgfischer)! - Stop an idle database connection from crashing the process.

  The connection pool had no `error` listener. node-postgres emits `error` on the
  pool when a backend or network fault hits an **idle** client, and an `error`
  event with no listener becomes an uncaught exception — so the process exited 1
  and the container restarted.

  Neon's pooler drops idle connections, so the worker hit this whenever it sat
  between builds: three restarts over eight days in the dogfood deployment, each
  after hours of inactivity, all `Connection terminated unexpectedly` thrown from
  `Client.idleListener`. The pool already replaces dead clients on its own; it
  just needed the fault logged instead of thrown.

  Web was unaffected in practice only because its traffic kept connections from
  going idle.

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
