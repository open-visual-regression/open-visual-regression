# @ovr/web

## 0.44.0

### Minor Changes

- [#925](https://github.com/open-visual-regression/open-visual-regression/pull/925) [`3aa23e5`](https://github.com/open-visual-regression/open-visual-regression/commit/3aa23e52d71ba59bf2fde03bb7fdc76e6b34487b) Thanks [@tgfischer](https://github.com/tgfischer)! - Flaky detection also flags a snapshot on the main branch that looked different when it was retried, so one flake is enough.

- [#922](https://github.com/open-visual-regression/open-visual-regression/pull/922) [`111e5fc`](https://github.com/open-visual-regression/open-visual-regression/commit/111e5fcc249198b713d308348f5b7c53e8d36b39) Thanks [@tgfischer](https://github.com/tgfischer)! - Changed snapshots on pull requests can be taken a second time, so one that flaked doesn't need review. Set `OVR_SNAPSHOT_RETRY_MAX_PERCENT=10` on the worker to turn it on.

- [#924](https://github.com/open-visual-regression/open-visual-regression/pull/924) [`e058556`](https://github.com/open-visual-regression/open-visual-regression/commit/e0585561fc00ebb019e1ee8ba7fc64d0827915d2) Thanks [@tgfischer](https://github.com/tgfischer)! - With `OVR_SNAPSHOT_RETRY_MAX_PERCENT` set, changed snapshots on the main branch are taken a second time too, so one that flaked doesn't stay the baseline.

- [#923](https://github.com/open-visual-regression/open-visual-regression/pull/923) [`04ffe77`](https://github.com/open-visual-regression/open-visual-regression/commit/04ffe777ae5aa9df4306dab71c6dfcb42cef07e9) Thanks [@tgfischer](https://github.com/tgfischer)! - Snapshots that looked different when they were retried are flagged `flaky`.

### Patch Changes

- [#928](https://github.com/open-visual-regression/open-visual-regression/pull/928) [`fc60c65`](https://github.com/open-visual-regression/open-visual-regression/commit/fc60c657d553d6adc95de792bc338689860536ed) Thanks [@tgfischer](https://github.com/tgfischer)! - Installing the Helm chart for the first time no longer fails on the migration Job, and an upgrade that changes `database.url` migrates the new database.

- [#918](https://github.com/open-visual-regression/open-visual-regression/pull/918) [`c308fad`](https://github.com/open-visual-regression/open-visual-regression/commit/c308fad44b68e35232621ec279be886700820406) Thanks [@tgfischer](https://github.com/tgfischer)! - Passwords no longer end up in the page URL, and so in server logs and browser history, when a form is submitted before the page finishes loading.

- [#919](https://github.com/open-visual-regression/open-visual-regression/pull/919) [`716383c`](https://github.com/open-visual-regression/open-visual-regression/commit/716383cda50625bddfa7f9e5b5955aafe3ddc79c) Thanks [@tgfischer](https://github.com/tgfischer)! - Signing in with an email and password no longer briefly shows an error page before the next page loads.

- [#917](https://github.com/open-visual-regression/open-visual-regression/pull/917) [`c014ac2`](https://github.com/open-visual-regression/open-visual-regression/commit/c014ac236405b23fda7937515d677930b3f29a1e) Thanks [@tgfischer](https://github.com/tgfischer)! - Following a link after your session has ended takes you to sign in and then back to that page, instead of showing "Not found" or "Something went wrong".

- [#929](https://github.com/open-visual-regression/open-visual-regression/pull/929) [`0b8f8a1`](https://github.com/open-visual-regression/open-visual-regression/commit/0b8f8a16be6e3adfd2f15e8db38c7f818927bcd6) Thanks [@tgfischer](https://github.com/tgfischer)! - Reviewing a snapshot at the moment its build finishes no longer leaves the build stuck as processing until it's marked as failed.

- [#910](https://github.com/open-visual-regression/open-visual-regression/pull/910) [`8591d69`](https://github.com/open-visual-regression/open-visual-regression/commit/8591d69db429c81fab706a87f4734b2cd1f209b3) Thanks [@tgfischer](https://github.com/tgfischer)! - Long parent branch names no longer make the build page scroll sideways on mobile. A build waiting for its parent build shows an hourglass next to the parent's branch.
- Updated dependencies [[`3aa23e5`](https://github.com/open-visual-regression/open-visual-regression/commit/3aa23e52d71ba59bf2fde03bb7fdc76e6b34487b), [`111e5fc`](https://github.com/open-visual-regression/open-visual-regression/commit/111e5fcc249198b713d308348f5b7c53e8d36b39), [`e058556`](https://github.com/open-visual-regression/open-visual-regression/commit/e0585561fc00ebb019e1ee8ba7fc64d0827915d2), [`04ffe77`](https://github.com/open-visual-regression/open-visual-regression/commit/04ffe777ae5aa9df4306dab71c6dfcb42cef07e9), [`0b8f8a1`](https://github.com/open-visual-regression/open-visual-regression/commit/0b8f8a16be6e3adfd2f15e8db38c7f818927bcd6)]:
  - @ovr/db@0.4.32
  - @ovr/builds@0.2.38
  - @ovr/queue@0.4.22
  - @ovr/api@0.5.27
  - @ovr/git-status@0.1.45
  - @ovr/reviews@0.1.53
  - @ovr/ui@0.1.12

## 0.43.0

### Minor Changes

- [#903](https://github.com/open-visual-regression/open-visual-regression/pull/903) [`a85429c`](https://github.com/open-visual-regression/open-visual-regression/commit/a85429c3198598662eeda4c34ea4b0fe18327050) Thanks [@tgfischer](https://github.com/tgfischer)! - The duration chart on the insights tab includes pull request builds, so it covers the same builds as the recent history card.

### Patch Changes

- [#901](https://github.com/open-visual-regression/open-visual-regression/pull/901) [`4b3870f`](https://github.com/open-visual-regression/open-visual-regression/commit/4b3870f0f36eb14244f1632522d7be2add395806) Thanks [@tgfischer](https://github.com/tgfischer)! - Screenshots wait for images that only start loading once an animation ends, so those images are no longer missing from some builds.

- [#900](https://github.com/open-visual-regression/open-visual-regression/pull/900) [`58b1768`](https://github.com/open-visual-regression/open-visual-regression/commit/58b1768920ca18691f931ede317a3946383dc276) Thanks [@tgfischer](https://github.com/tgfischer)! - Screenshots no longer miss a background image that Storybook was still loading as it started, in projects that don't reload between snapshots or use a 1280×720 viewport.

- [#871](https://github.com/open-visual-regression/open-visual-regression/pull/871) [`17f14b8`](https://github.com/open-visual-regression/open-visual-regression/commit/17f14b835c75d89a833edfe5f5ab5995559c5ef1) Thanks [@renovate](https://github.com/apps/renovate)! - Bundled dependencies are updated to their latest minor and patch releases.

- [#906](https://github.com/open-visual-regression/open-visual-regression/pull/906) [`d775cd6`](https://github.com/open-visual-regression/open-visual-regression/commit/d775cd6ddd02b3a699fbfdd086e188763199ba48) Thanks [@tgfischer](https://github.com/tgfischer)! - Builds no longer stay in progress until they time out when a worker stops right after capturing a snapshot, because the next attempt now compares that snapshot.

- [#899](https://github.com/open-visual-regression/open-visual-regression/pull/899) [`3f690f7`](https://github.com/open-visual-regression/open-visual-regression/commit/3f690f72897c4c19350fede6536d7c7309478d3b) Thanks [@tgfischer](https://github.com/tgfischer)! - Captures handed to another worker during a shutdown no longer log `job failed` errors. Web page errors are logged with their cause, and background prerenders no longer log false ones.

- [#902](https://github.com/open-visual-regression/open-visual-regression/pull/902) [`908b908`](https://github.com/open-visual-regression/open-visual-regression/commit/908b90891b652e072feaf4f75bdb02648d2b5272) Thanks [@tgfischer](https://github.com/tgfischer)! - The recent history card on the insights tab loads faster in projects with many builds.

- [#897](https://github.com/open-visual-regression/open-visual-regression/pull/897) [`93d5c20`](https://github.com/open-visual-regression/open-visual-regression/commit/93d5c205373bd6c52adf6c5b59a7a0e7a0228424) Thanks [@tgfischer](https://github.com/tgfischer)! - Workers no longer pause after each Storybook download to measure every build in their cache, so a long-running worker stays as fast as a new one.

- [#904](https://github.com/open-visual-regression/open-visual-regression/pull/904) [`978b1b2`](https://github.com/open-visual-regression/open-visual-regression/commit/978b1b2f99c7ffcd4bc2c1652a2c16a0802b5ad2) Thanks [@tgfischer](https://github.com/tgfischer)! - Large background images are no longer blank in some WebKit screenshots. With `ovr capture storybook`, that needs Playwright 1.66.1 or later. Snapshots approved with a blank image change once.
- Updated dependencies [[`a85429c`](https://github.com/open-visual-regression/open-visual-regression/commit/a85429c3198598662eeda4c34ea4b0fe18327050), [`908b908`](https://github.com/open-visual-regression/open-visual-regression/commit/908b90891b652e072feaf4f75bdb02648d2b5272), [`93d5c20`](https://github.com/open-visual-regression/open-visual-regression/commit/93d5c205373bd6c52adf6c5b59a7a0e7a0228424)]:
  - @ovr/api@0.5.26
  - @ovr/db@0.4.31
  - @ovr/builds@0.2.37
  - @ovr/reviews@0.1.52
  - @ovr/git-status@0.1.44
  - @ovr/queue@0.4.21
  - @ovr/ui@0.1.12

## 0.42.0

### Minor Changes

- [#883](https://github.com/open-visual-regression/open-visual-regression/pull/883) [`3293486`](https://github.com/open-visual-regression/open-visual-regression/commit/3293486ce6488791cf35085e06a4dc906802324f) Thanks [@tgfischer](https://github.com/tgfischer)! - Open a snapshot from the snapshots page and go through the rest with previous and next, in the same order and with the same filters, across projects.

- [#895](https://github.com/open-visual-regression/open-visual-regression/pull/895) [`aa701a6`](https://github.com/open-visual-regression/open-visual-regression/commit/aa701a68c276258ef703bc8bba4200406272c4a0) Thanks [@tgfischer](https://github.com/tgfischer)! - The insights tab charts how long a snapshot took in main branch builds, next to the median from new builds. Upgrading runs a quick migration that adds a table.

- [#894](https://github.com/open-visual-regression/open-visual-regression/pull/894) [`347212a`](https://github.com/open-visual-regression/open-visual-regression/commit/347212a4cc77e6282e74b6e2c1114fc292bee6b8) Thanks [@tgfischer](https://github.com/tgfischer)! - A new insights tab on the snapshot page shows how the snapshot did in its last 50 builds.

- [#892](https://github.com/open-visual-regression/open-visual-regression/pull/892) [`7a1e8d8`](https://github.com/open-visual-regression/open-visual-regression/commit/7a1e8d86a6dfd5a4d00e73868d6e6f5ca99067d8) Thanks [@tgfischer](https://github.com/tgfischer)! - Opening a snapshot from the snapshots page now shows its screenshot at full width, without the review controls, and links to its project and build.

- [#878](https://github.com/open-visual-regression/open-visual-regression/pull/878) [`5c51f8b`](https://github.com/open-visual-regression/open-visual-regression/commit/5c51f8b94aac2fb03daa15566019145f88396c92) Thanks [@tgfischer](https://github.com/tgfischer)! - Sort the snapshots page by name or duration, in either direction, so you can find the slowest snapshots across every project.

- [#877](https://github.com/open-visual-regression/open-visual-regression/pull/877) [`4865945`](https://github.com/open-visual-regression/open-visual-regression/commit/4865945c7f8f0f31dbdf87b151125f0d304ae26d) Thanks [@tgfischer](https://github.com/tgfischer)! - Sort a build's snapshots by status, name, or duration, in either direction. Previous and next on the snapshot page follow the order you picked.

- [#887](https://github.com/open-visual-regression/open-visual-regression/pull/887) [`0e43965`](https://github.com/open-visual-regression/open-visual-regression/commit/0e43965b9025f04c396fc1ba1409e2e3562c5ea0) Thanks [@tgfischer](https://github.com/tgfischer)! - `--only-affected` with `--base-branch` only takes the snapshots a stacked pull request's own changes can affect, and reuses the rest from its parent build.

- [#884](https://github.com/open-visual-regression/open-visual-regression/pull/884) [`b731b14`](https://github.com/open-visual-regression/open-visual-regression/commit/b731b14167146d5bbe24bfb52f5abecea2310b6f) Thanks [@tgfischer](https://github.com/tgfischer)! - Compare a stacked pull request with its parent build, the build of the pull request below it, by passing `--base-branch`. Each pull request then only shows its own changes.

- [#886](https://github.com/open-visual-regression/open-visual-regression/pull/886) [`2a78fd7`](https://github.com/open-visual-regression/open-visual-regression/commit/2a78fd777332fa5a5c62a11c7af42bb2b9badd21) Thanks [@tgfischer](https://github.com/tgfischer)! - A stacked build waits up to 5 minutes for its parent build to be uploaded. Set `OVR_PARENT_BUILD_WAIT_MINUTES` to change that.

- [#885](https://github.com/open-visual-regression/open-visual-regression/pull/885) [`7eca1ad`](https://github.com/open-visual-regression/open-visual-regression/commit/7eca1adfe6139331820866976a2751250c022796) Thanks [@tgfischer](https://github.com/tgfischer)! - A stacked build waits for its parent build before it's compared, so you can push a whole stack at once.

### Patch Changes

- [#881](https://github.com/open-visual-regression/open-visual-regression/pull/881) [`da4a25f`](https://github.com/open-visual-regression/open-visual-regression/commit/da4a25f735ac457add51edea6290e8532fb8e266) Thanks [@tgfischer](https://github.com/tgfischer)! - Snapshots no longer fail when a page logs thousands of messages. The logs keep the first 1,000 console messages and 1,000 page errors, and say how many were dropped.

- [#874](https://github.com/open-visual-regression/open-visual-regression/pull/874) [`056e4f1`](https://github.com/open-visual-regression/open-visual-regression/commit/056e4f1e029c38f794094f68443028678095c608) Thanks [@tgfischer](https://github.com/tgfischer)! - The build and snapshot pages show the same duration as the slowest snapshots list. Older snapshots without a recorded duration show none.

- [#880](https://github.com/open-visual-regression/open-visual-regression/pull/880) [`0632d68`](https://github.com/open-visual-regression/open-visual-regression/commit/0632d681147e43027d8641134165a2849eee5b6f) Thanks [@tgfischer](https://github.com/tgfischer)! - Hovering the duration line in the slowest snapshots card no longer shows a dot or changes the cursor.
- Updated dependencies [[`3293486`](https://github.com/open-visual-regression/open-visual-regression/commit/3293486ce6488791cf35085e06a4dc906802324f), [`aa701a6`](https://github.com/open-visual-regression/open-visual-regression/commit/aa701a68c276258ef703bc8bba4200406272c4a0), [`056e4f1`](https://github.com/open-visual-regression/open-visual-regression/commit/056e4f1e029c38f794094f68443028678095c608), [`347212a`](https://github.com/open-visual-regression/open-visual-regression/commit/347212a4cc77e6282e74b6e2c1114fc292bee6b8), [`4865945`](https://github.com/open-visual-regression/open-visual-regression/commit/4865945c7f8f0f31dbdf87b151125f0d304ae26d), [`0632d68`](https://github.com/open-visual-regression/open-visual-regression/commit/0632d681147e43027d8641134165a2849eee5b6f), [`0e43965`](https://github.com/open-visual-regression/open-visual-regression/commit/0e43965b9025f04c396fc1ba1409e2e3562c5ea0), [`b731b14`](https://github.com/open-visual-regression/open-visual-regression/commit/b731b14167146d5bbe24bfb52f5abecea2310b6f), [`2a78fd7`](https://github.com/open-visual-regression/open-visual-regression/commit/2a78fd777332fa5a5c62a11c7af42bb2b9badd21), [`7eca1ad`](https://github.com/open-visual-regression/open-visual-regression/commit/7eca1adfe6139331820866976a2751250c022796)]:
  - @ovr/api@0.5.25
  - @ovr/db@0.4.30
  - @ovr/builds@0.2.36
  - @ovr/ui@0.1.12
  - @ovr/git-status@0.1.43
  - @ovr/queue@0.4.20
  - @ovr/reviews@0.1.51

## 0.41.1

### Patch Changes

- [#867](https://github.com/open-visual-regression/open-visual-regression/pull/867) [`97a0d7a`](https://github.com/open-visual-regression/open-visual-regression/commit/97a0d7ac7b3c19a4eadc9819678d82680ea5c9ca) Thanks [@tgfischer](https://github.com/tgfischer)! - The projects, builds and snapshots links on the overview page are compact buttons beside the heading, or a menu on small screens, so the charts sit higher.

## 0.41.0

### Minor Changes

- [#847](https://github.com/open-visual-regression/open-visual-regression/pull/847) [`fe9d5a6`](https://github.com/open-visual-regression/open-visual-regression/commit/fe9d5a680e97e854dad6b81177e62d6b3663bfd9) Thanks [@tgfischer](https://github.com/tgfischer)! - **view code** on the snapshot page opens the snapshot's code on GitHub. It shows for builds uploaded with this CLI version or newer, in projects with a git integration.

### Patch Changes

- [#861](https://github.com/open-visual-regression/open-visual-regression/pull/861) [`733a615`](https://github.com/open-visual-regression/open-visual-regression/commit/733a615159e0a7b442ee1c44e0c57938f186c015) Thanks [@tgfischer](https://github.com/tgfischer)! - The build page's actions menu on small screens lists its options as plain text, without icons.

- [#852](https://github.com/open-visual-regression/open-visual-regression/pull/852) [`d452c4a`](https://github.com/open-visual-regression/open-visual-regression/commit/d452c4a15a3986de8daa3b2a5d913a0a9be6545e) Thanks [@tgfischer](https://github.com/tgfischer)! - Scrollbars are now dark, like the rest of the app.

- [#846](https://github.com/open-visual-regression/open-visual-regression/pull/846) [`e468fe0`](https://github.com/open-visual-regression/open-visual-regression/commit/e468fe010fe8815a587bf18a9f8eaa8c22b981c1) Thanks [@tgfischer](https://github.com/tgfischer)! - Screen readers now announce links styled as text or buttons, such as **view story**, as links instead of buttons.

- [#851](https://github.com/open-visual-regression/open-visual-regression/pull/851) [`c5aac95`](https://github.com/open-visual-regression/open-visual-regression/commit/c5aac95b0620ced4c2a0fefeee5057dea3181640) Thanks [@tgfischer](https://github.com/tgfischer)! - The snapshot page's sidebar has a line between it and the snapshot.
- Updated dependencies [[`d452c4a`](https://github.com/open-visual-regression/open-visual-regression/commit/d452c4a15a3986de8daa3b2a5d913a0a9be6545e), [`fe9d5a6`](https://github.com/open-visual-regression/open-visual-regression/commit/fe9d5a680e97e854dad6b81177e62d6b3663bfd9)]:
  - @ovr/ui@0.1.11
  - @ovr/api@0.5.24
  - @ovr/builds@0.2.35
  - @ovr/db@0.4.29
  - @ovr/git-status@0.1.42
  - @ovr/queue@0.4.19
  - @ovr/reviews@0.1.50

## 0.40.0

### Minor Changes

- [#842](https://github.com/open-visual-regression/open-visual-regression/pull/842) [`b80057c`](https://github.com/open-visual-regression/open-visual-regression/commit/b80057cb3c2926251ce8870cda854d7fe6b39b8c) Thanks [@tgfischer](https://github.com/tgfischer)! - New projects keep builds for 30 days by default instead of 90. Existing projects keep their current setting. Change **retention days** in a project's settings to keep builds longer.

- [#840](https://github.com/open-visual-regression/open-visual-regression/pull/840) [`feb6128`](https://github.com/open-visual-regression/open-visual-regression/commit/feb61280315f755d9bcbcfdb49e6fd76c6ebcab1) Thanks [@tgfischer](https://github.com/tgfischer)! - The overview page charts how long snapshots take each day, starting from this version. Upgrading runs a quick migration that adds two tables.

- [#838](https://github.com/open-visual-regression/open-visual-regression/pull/838) [`e49aa1d`](https://github.com/open-visual-regression/open-visual-regression/commit/e49aa1df964328946de1edf7ab4a963e7faf4ed0) Thanks [@tgfischer](https://github.com/tgfischer)! - The overview page lists the 25 slowest snapshots on main, with a small graph of their recent durations. Upgrading replaces an index on the snapshots table. Builds keep running while it does, but it can take a few minutes on large installs.

### Patch Changes

- [#835](https://github.com/open-visual-regression/open-visual-regression/pull/835) [`64c9143`](https://github.com/open-visual-regression/open-visual-regression/commit/64c9143d633a073f1cf12682cd70ae0d9f6c7d3e) Thanks [@tgfischer](https://github.com/tgfischer)! - Builds no longer capture and list every snapshot twice when the worker restarts or loses its database connection while preparing them.

- [#834](https://github.com/open-visual-regression/open-visual-regression/pull/834) [`41b3c41`](https://github.com/open-visual-regression/open-visual-regression/commit/41b3c410ce850013de113e778ffdac9fbee24514) Thanks [@tgfischer](https://github.com/tgfischer)! - Builds with more than about 3,800 snapshots no longer fail before anything is captured.

- [#843](https://github.com/open-visual-regression/open-visual-regression/pull/843) [`f646332`](https://github.com/open-visual-regression/open-visual-regression/commit/f6463323198735934e8f0aba834629c24f69f7fe) Thanks [@tgfischer](https://github.com/tgfischer)! - Clicking a label in the new project form now focuses its field, and screen readers announce each field's name.

- [#833](https://github.com/open-visual-regression/open-visual-regression/pull/833) [`e0b1102`](https://github.com/open-visual-regression/open-visual-regression/commit/e0b1102f9df07c9bad3cdccb722e7bdf288f1336) Thanks [@tgfischer](https://github.com/tgfischer)! - Each snapshot now records how long it took. Upgrading runs a quick migration that adds a column to the snapshots table.
- Updated dependencies [[`b80057c`](https://github.com/open-visual-regression/open-visual-regression/commit/b80057cb3c2926251ce8870cda854d7fe6b39b8c), [`64c9143`](https://github.com/open-visual-regression/open-visual-regression/commit/64c9143d633a073f1cf12682cd70ae0d9f6c7d3e), [`41b3c41`](https://github.com/open-visual-regression/open-visual-regression/commit/41b3c410ce850013de113e778ffdac9fbee24514), [`feb6128`](https://github.com/open-visual-regression/open-visual-regression/commit/feb61280315f755d9bcbcfdb49e6fd76c6ebcab1), [`e49aa1d`](https://github.com/open-visual-regression/open-visual-regression/commit/e49aa1df964328946de1edf7ab4a963e7faf4ed0), [`e0b1102`](https://github.com/open-visual-regression/open-visual-regression/commit/e0b1102f9df07c9bad3cdccb722e7bdf288f1336)]:
  - @ovr/db@0.4.28
  - @ovr/api@0.5.23
  - @ovr/builds@0.2.34
  - @ovr/ui@0.1.10
  - @ovr/git-status@0.1.41
  - @ovr/queue@0.4.18
  - @ovr/reviews@0.1.49

## 0.39.0

### Minor Changes

- [#825](https://github.com/open-visual-regression/open-visual-regression/pull/825) [`a549616`](https://github.com/open-visual-regression/open-visual-regression/commit/a5496168ebfac5c8ae7fb3f5925c0852e51db4f6) Thanks [@tgfischer](https://github.com/tgfischer)! - The users list shows people your identity provider deactivated as `deactivated`, so you can tell who no longer has access.

- [#828](https://github.com/open-visual-regression/open-visual-regression/pull/828) [`22ea509`](https://github.com/open-visual-regression/open-visual-regression/commit/22ea509940b5aa08657fd17c144c95ab74c3051a) Thanks [@tgfischer](https://github.com/tgfischer)! - The overview page charts the builds published per hour over the past three days, broken down by status.

- [#829](https://github.com/open-visual-regression/open-visual-regression/pull/829) [`2ac09b3`](https://github.com/open-visual-regression/open-visual-regression/commit/2ac09b3f62814a9351bba1b870d938b0bc71e3d0) Thanks [@tgfischer](https://github.com/tgfischer)! - The overview page also charts the snapshots processed per hour over the past three days. It starts empty and fills in as builds finish after you upgrade.

- [#795](https://github.com/open-visual-regression/open-visual-regression/pull/795) [`65c14d7`](https://github.com/open-visual-regression/open-visual-regression/commit/65c14d72bccf0aad6cc5706443d9675499f83226) Thanks [@tgfischer](https://github.com/tgfischer)! - Diffs catch color changes they used to miss, like white turning pale yellow or a green getting darker. Some snapshots that passed before may now need review.

- [#824](https://github.com/open-visual-regression/open-visual-regression/pull/824) [`7db4a89`](https://github.com/open-visual-regression/open-visual-regression/commit/7db4a897df113b7459b1046e897f181ac674778b) Thanks [@tgfischer](https://github.com/tgfischer)! - Your identity provider can deactivate people in OVR through SCIM, which signs them out and stops their access tokens. Set `OVR_SCIM_TOKEN` to [turn it on](https://docs.openvisualregression.com/self-hosting/sso#deactivate-people-automatically).

- [#778](https://github.com/open-visual-regression/open-visual-regression/pull/778) [`df22452`](https://github.com/open-visual-regression/open-visual-regression/commit/df2245286c060ccc77bef7ca4e95317d8af9be90) Thanks [@tgfischer](https://github.com/tgfischer)! - With SSO through a trusted proxy, the navigation bar shows each person's profile picture from the token's `picture` claim. Set `OVR_AUTH_PROXY_PICTURE_CLAIM` to read a different claim.

### Patch Changes

- [#827](https://github.com/open-visual-regression/open-visual-regression/pull/827) [`769e3bf`](https://github.com/open-visual-regression/open-visual-regression/commit/769e3bffcf06e9f612917a2c2c5f2714a6e22c27) Thanks [@tgfischer](https://github.com/tgfischer)! - Snapshot counts of 1,000 or more in the build header have a thousands separator, and the coloured squares line up with their labels.

- [#789](https://github.com/open-visual-regression/open-visual-regression/pull/789) [`d78d36a`](https://github.com/open-visual-regression/open-visual-regression/commit/d78d36a80ffccbe88f451c85e74d2813badfa79a) Thanks [@tgfischer](https://github.com/tgfischer)! - The optional queue inspector runs Bull Board 9, and the metrics endpoints run OpenTelemetry 3. Metric names and labels stay the same.

- [#791](https://github.com/open-visual-regression/open-visual-regression/pull/791) [`59287d2`](https://github.com/open-visual-regression/open-visual-regression/commit/59287d29c32f3e0611dde76d5915f5729b361399) Thanks [@tgfischer](https://github.com/tgfischer)! - Background jobs run on BullMQ 6, and queued jobs carry over. The `ovr_queue_jobs` metric no longer reports `state="paused"`, which was always zero, so drop it from any alerts.

- [#822](https://github.com/open-visual-regression/open-visual-regression/pull/822) [`9892b79`](https://github.com/open-visual-regression/open-visual-regression/commit/9892b790db2bfcc68d274e1a0b999e9c5bcffa00) Thanks [@tgfischer](https://github.com/tgfischer)! - Snapshot cards in the overview page's carousels no longer have their edges cut off when you hover over them or focus them with the keyboard.

- [#788](https://github.com/open-visual-regression/open-visual-regression/pull/788) [`1d2f871`](https://github.com/open-visual-regression/open-visual-regression/commit/1d2f871291e6b3a410965bb54e29f4338e5def36) Thanks [@tgfischer](https://github.com/tgfischer)! - The CLI and Docker images ship current dependency releases, including Next.js 16.5.3, React 19.3 and Better Auth 1.7.31.

- [#803](https://github.com/open-visual-regression/open-visual-regression/pull/803) [`fc7dbac`](https://github.com/open-visual-regression/open-visual-regression/commit/fc7dbac9353d824104b9f0088ac015947e9f47a1) Thanks [@tgfischer](https://github.com/tgfischer)! - Upgrading deletes any git access token that was saved while 0.36 was being installed. Projects already post checks as the GitHub App, so nothing else changes.

- [#802](https://github.com/open-visual-regression/open-visual-regression/pull/802) [`df628d4`](https://github.com/open-visual-regression/open-visual-regression/commit/df628d4efe2b828163db01e1ca4c09e0ea4caae0) Thanks [@tgfischer](https://github.com/tgfischer)! - Upgrading drops the `job_settings` and `sso_provider` tables, which OVR no longer uses. No settings are lost.

- [#806](https://github.com/open-visual-regression/open-visual-regression/pull/806) [`7395128`](https://github.com/open-visual-regression/open-visual-regression/commit/739512881ac1e1d61955688734db83996437f160) Thanks [@tgfischer](https://github.com/tgfischer)! - Accepting an invitation no longer fails with "User already exists" for people who were removed, or whose first attempt failed. They join as a reviewer with their existing password.

- [#794](https://github.com/open-visual-regression/open-visual-regression/pull/794) [`1874c6c`](https://github.com/open-visual-regression/open-visual-regression/commit/1874c6c851971e1ae34dad7a982747a1d5029491) Thanks [@tgfischer](https://github.com/tgfischer)! - Captures run on Playwright 1.66 and its newer Chromium. Some snapshots may change once where the new browser draws them differently.

- [#807](https://github.com/open-visual-regression/open-visual-regression/pull/807) [`1699a22`](https://github.com/open-visual-regression/open-visual-regression/commit/1699a220d59d272450c8670dd848c89efead3d55) Thanks [@tgfischer](https://github.com/tgfischer)! - Removing someone from OVR now ends their access. Before, they could stay signed in and sign back in.

- [#823](https://github.com/open-visual-regression/open-visual-regression/pull/823) [`f444432`](https://github.com/open-visual-regression/open-visual-regression/commit/f444432bbe005ec4e38fc749d086ae220007cade) Thanks [@tgfischer](https://github.com/tgfischer)! - A first SSO sign-in that fails while creating the account no longer leaves a user behind. Upgrading also adds the tables SCIM uses.

- [#812](https://github.com/open-visual-regression/open-visual-regression/pull/812) [`1961d9b`](https://github.com/open-visual-regression/open-visual-regression/commit/1961d9b77f800e2b927db279f2da70223b316168) Thanks [@tgfischer](https://github.com/tgfischer)! - When an SSO sign-in fails unexpectedly, the web logs now say who it was and include the full error.

- [#811](https://github.com/open-visual-regression/open-visual-regression/pull/811) [`f14b41b`](https://github.com/open-visual-regression/open-visual-regression/commit/f14b41b8e8f29b9b33c2c7347947e75c952c195e) Thanks [@tgfischer](https://github.com/tgfischer)! - Signing in through SSO cancels pending invitations, so people who join that way no longer appear twice in the users list. Admins can also remove invitations while SSO is on.

- [#786](https://github.com/open-visual-regression/open-visual-regression/pull/786) [`c4f03a6`](https://github.com/open-visual-regression/open-visual-regression/commit/c4f03a60b9947d2946e104a3182c5a8029be749a) Thanks [@tgfischer](https://github.com/tgfischer)! - Storybook uploads are extracted with `tar` 8, which stops a crafted archive from writing links outside its folder or exhausting the worker's memory.

- [#805](https://github.com/open-visual-regression/open-visual-regression/pull/805) [`5e3ea74`](https://github.com/open-visual-regression/open-visual-regression/commit/5e3ea748a5e176da235fa7282a324d0f180fbf01) Thanks [@tgfischer](https://github.com/tgfischer)! - A project with no builds suggests `ovr upload storybook` for the first upload, in place of the deprecated `ovr snapshot storybook`.
- Updated dependencies [[`769e3bf`](https://github.com/open-visual-regression/open-visual-regression/commit/769e3bffcf06e9f612917a2c2c5f2714a6e22c27), [`59287d2`](https://github.com/open-visual-regression/open-visual-regression/commit/59287d29c32f3e0611dde76d5915f5729b361399), [`9892b79`](https://github.com/open-visual-regression/open-visual-regression/commit/9892b790db2bfcc68d274e1a0b999e9c5bcffa00), [`a549616`](https://github.com/open-visual-regression/open-visual-regression/commit/a5496168ebfac5c8ae7fb3f5925c0852e51db4f6), [`fc7dbac`](https://github.com/open-visual-regression/open-visual-regression/commit/fc7dbac9353d824104b9f0088ac015947e9f47a1), [`df628d4`](https://github.com/open-visual-regression/open-visual-regression/commit/df628d4efe2b828163db01e1ca4c09e0ea4caae0), [`22ea509`](https://github.com/open-visual-regression/open-visual-regression/commit/22ea509940b5aa08657fd17c144c95ab74c3051a), [`2ac09b3`](https://github.com/open-visual-regression/open-visual-regression/commit/2ac09b3f62814a9351bba1b870d938b0bc71e3d0), [`1699a22`](https://github.com/open-visual-regression/open-visual-regression/commit/1699a220d59d272450c8670dd848c89efead3d55), [`f444432`](https://github.com/open-visual-regression/open-visual-regression/commit/f444432bbe005ec4e38fc749d086ae220007cade), [`f14b41b`](https://github.com/open-visual-regression/open-visual-regression/commit/f14b41b8e8f29b9b33c2c7347947e75c952c195e), [`c4f03a6`](https://github.com/open-visual-regression/open-visual-regression/commit/c4f03a60b9947d2946e104a3182c5a8029be749a)]:
  - @ovr/ui@0.1.9
  - @ovr/queue@0.4.17
  - @ovr/api@0.5.22
  - @ovr/db@0.4.27
  - @ovr/builds@0.2.33
  - @ovr/reviews@0.1.48
  - @ovr/git-status@0.1.40

## 0.38.0

### Minor Changes

- [#762](https://github.com/open-visual-regression/open-visual-regression/pull/762) [`1de5d7e`](https://github.com/open-visual-regression/open-visual-regression/commit/1de5d7e3a10596a84b4bd8ed8b138e7c0c2a65e4) Thanks [@tgfischer](https://github.com/tgfischer)! - Builds list and build pages mark a rebuild or CI re-run of the same commit with a "run 2", "run 3" badge, so its builds can be told apart. The builds API returns it as `runNumber`.

- [#767](https://github.com/open-visual-regression/open-visual-regression/pull/767) [`db1a99d`](https://github.com/open-visual-regression/open-visual-regression/commit/db1a99d0571ee22f5e053a711f283ccff06fc2f9) Thanks [@tgfischer](https://github.com/tgfischer)! - The organization's diff highlight setting under **Settings → Builds** is removed. Diff images now default to smart, which outlines each element that changed. To keep marking every changed pixel, set `diff: { highlight: "exact" }` in `ovr.config`, or `parameters.ovr.diff.highlight` on a story.

- [#772](https://github.com/open-visual-regression/open-visual-regression/pull/772) [`70022be`](https://github.com/open-visual-regression/open-visual-regression/commit/70022be97a87484a7b93efe52d9eb6acc76ccdc0) Thanks [@tgfischer](https://github.com/tgfischer)! - The snapshot page no longer has a **slider** view. Zoom into a snapshot and switch between **baseline** and **new** to compare the two in the same place.

- [#775](https://github.com/open-visual-regression/open-visual-regression/pull/775) [`408eb65`](https://github.com/open-visual-regression/open-visual-regression/commit/408eb6590acea2600fc1970c7a370a8fc448ffff) Thanks [@tgfischer](https://github.com/tgfischer)! - The snapshot page's **diff** switch is now in the actions row, next to a new **zoom** button. On phones, both are in the **⋯** menu.

- [#776](https://github.com/open-visual-regression/open-visual-regression/pull/776) [`9a86f90`](https://github.com/open-visual-regression/open-visual-regression/commit/9a86f90fcbc266ab6835b16f743fb6b38c0c91a3) Thanks [@tgfischer](https://github.com/tgfischer)! - On the snapshot page, press **Shift+D** to turn the diff on or off. In the zoom view, press **Shift+T** to switch between **baseline** and **new**.

- [#765](https://github.com/open-visual-regression/open-visual-regression/pull/765) [`7d72993`](https://github.com/open-visual-regression/open-visual-regression/commit/7d72993f0961959160f15a742ec8d0d4bc4c554b) Thanks [@tgfischer](https://github.com/tgfischer)! - Stories can set `parameters.ovr.diff.highlight` to `"exact"` or `"smart"` to replace the organization's diff highlight. `parameters.ovr.diff.threshold` replaces the deprecated `diffThreshold`, which still works.

### Patch Changes

- [#770](https://github.com/open-visual-regression/open-visual-regression/pull/770) [`94a5e15`](https://github.com/open-visual-regression/open-visual-regression/commit/94a5e1541194aba0e652d8ed99895d78b986b9fe) Thanks [@tgfischer](https://github.com/tgfischer)! - The build header's details row no longer leaves a large gap between lines when it wraps.

- [#766](https://github.com/open-visual-regression/open-visual-regression/pull/766) [`07870f6`](https://github.com/open-visual-regression/open-visual-regression/commit/07870f666ef6f72d00ef1826bddc152d3ca3e078) Thanks [@tgfischer](https://github.com/tgfischer)! - `ovr.config` groups diff settings under `diff`: `diff.threshold` replaces the deprecated `diffThreshold`, which still works with a warning, and `diff.highlight` replaces the organization's diff highlight for a build.

- [#771](https://github.com/open-visual-regression/open-visual-regression/pull/771) [`859c1ac`](https://github.com/open-visual-regression/open-visual-regression/commit/859c1ac00c0dc7d53201b096204983a220777330) Thanks [@tgfischer](https://github.com/tgfischer)! - Build links in a check's table open the whole build, and check descriptions drop "visual", as in `changes need review`. Check names are unchanged, so required checks keep working.

- [#764](https://github.com/open-visual-regression/open-visual-regression/pull/764) [`c57184e`](https://github.com/open-visual-regression/open-visual-regression/commit/c57184eaf8b7ba8f2d96c6044faba3938e4f426c) Thanks [@tgfischer](https://github.com/tgfischer)! - Build uploads no longer fail with `400 Bad Request` on rustfs 1.1.0 and other S3-compatible stores that check upload checksums.

- [#763](https://github.com/open-visual-regression/open-visual-regression/pull/763) [`c80dc03`](https://github.com/open-visual-regression/open-visual-regression/commit/c80dc030c973aa6d1be0f8e6b75a00898c208429) Thanks [@tgfischer](https://github.com/tgfischer)! - Smart diffs mark the element that changed inside an iframe instead of the whole iframe. Diffs against older baselines outline changed areas rather than elements until those baselines are captured again.

- [#774](https://github.com/open-visual-regression/open-visual-regression/pull/774) [`7bda7d3`](https://github.com/open-visual-regression/open-visual-regression/commit/7bda7d3ef7d9ebd1c558714a0f2105bc1ca5338c) Thanks [@tgfischer](https://github.com/tgfischer)! - On phones, the snapshot page's **view latest build** and **rebuild** are in a **⋯** menu, so the actions row fits on one line.

- [#773](https://github.com/open-visual-regression/open-visual-regression/pull/773) [`e61a03f`](https://github.com/open-visual-regression/open-visual-regression/commit/e61a03f7b53264a61deb124fce454a191b751a1e) Thanks [@tgfischer](https://github.com/tgfischer)! - On phones, the zoom view's toolbar keeps only **baseline**, **new**, **diff**, and close, so it fits on one row. Pinch to zoom.
- Updated dependencies [[`1de5d7e`](https://github.com/open-visual-regression/open-visual-regression/commit/1de5d7e3a10596a84b4bd8ed8b138e7c0c2a65e4), [`07870f6`](https://github.com/open-visual-regression/open-visual-regression/commit/07870f666ef6f72d00ef1826bddc152d3ca3e078), [`859c1ac`](https://github.com/open-visual-regression/open-visual-regression/commit/859c1ac00c0dc7d53201b096204983a220777330), [`c57184e`](https://github.com/open-visual-regression/open-visual-regression/commit/c57184eaf8b7ba8f2d96c6044faba3938e4f426c), [`db1a99d`](https://github.com/open-visual-regression/open-visual-regression/commit/db1a99d0571ee22f5e053a711f283ccff06fc2f9), [`7d72993`](https://github.com/open-visual-regression/open-visual-regression/commit/7d72993f0961959160f15a742ec8d0d4bc4c554b)]:
  - @ovr/api@0.5.21
  - @ovr/db@0.4.26
  - @ovr/builds@0.2.32
  - @ovr/queue@0.4.16
  - @ovr/git-status@0.1.39
  - @ovr/storage@0.1.5
  - @ovr/reviews@0.1.47
  - @ovr/ui@0.1.8

## 0.37.0

### Minor Changes

- [#757](https://github.com/open-visual-regression/open-visual-regression/pull/757) [`1ae2aac`](https://github.com/open-visual-regression/open-visual-regression/commit/1ae2aaca764d3141be4b14bc5fa803ecc237a0d8) Thanks [@tgfischer](https://github.com/tgfischer)! - A project's check on GitHub links to its build and shows a table of the build's status, how many snapshots it captured, how many changed, and how many failed, so you can open the build straight from the checks page.

- [#758](https://github.com/open-visual-regression/open-visual-regression/pull/758) [`08ec634`](https://github.com/open-visual-regression/open-visual-regression/commit/08ec634ccf203139af21146b56431a1a2960ab60) Thanks [@tgfischer](https://github.com/tgfischer)! - The combined `Open Visual Regression` check on GitHub shows a table of the commit's latest build for each project, with its status, snapshot counts, and a link to the build.

### Patch Changes

- [#759](https://github.com/open-visual-regression/open-visual-regression/pull/759) [`75a9432`](https://github.com/open-visual-regression/open-visual-regression/commit/75a94324f772fda80c9a623c1d7ffa7238d84220) Thanks [@tgfischer](https://github.com/tgfischer)! - A story that fails to capture or render keeps showing the baseline it was compared against, instead of showing as new once a later build replaces that baseline.

- [#755](https://github.com/open-visual-regression/open-visual-regression/pull/755) [`ddfcbbf`](https://github.com/open-visual-regression/open-visual-regression/commit/ddfcbbf74c2ae7c96cd0b81b4b3d9806c218c51a) Thanks [@tgfischer](https://github.com/tgfischer)! - The snapshot page shows the new badge before the status badge, matching the order on snapshot cards.

- [#756](https://github.com/open-visual-regression/open-visual-regression/pull/756) [`9338770`](https://github.com/open-visual-regression/open-visual-regression/commit/93387701c49afcece25a96f54945d9ece84d0dce) Thanks [@tgfischer](https://github.com/tgfischer)! - A build's GitHub check no longer briefly shows the result of an older build for the same commit, such as "build canceled", while the newer build is still running.
- Updated dependencies [[`1ae2aac`](https://github.com/open-visual-regression/open-visual-regression/commit/1ae2aaca764d3141be4b14bc5fa803ecc237a0d8), [`08ec634`](https://github.com/open-visual-regression/open-visual-regression/commit/08ec634ccf203139af21146b56431a1a2960ab60), [`9338770`](https://github.com/open-visual-regression/open-visual-regression/commit/93387701c49afcece25a96f54945d9ece84d0dce)]:
  - @ovr/git-status@0.1.38
  - @ovr/db@0.4.25
  - @ovr/builds@0.2.31
  - @ovr/queue@0.4.15
  - @ovr/reviews@0.1.46

## 0.36.0

### Minor Changes

- [#750](https://github.com/open-visual-regression/open-visual-regression/pull/750) [`9dd35df`](https://github.com/open-visual-regression/open-visual-regression/commit/9dd35df7a567610121a077732036e1e990debc0c) Thanks [@tgfischer](https://github.com/tgfischer)! - The builds branch filter lists the project's default branch first. On the all-builds page, every project's default branch comes first.

- [#741](https://github.com/open-visual-regression/open-visual-regression/pull/741) [`c963c22`](https://github.com/open-visual-regression/open-visual-regression/commit/c963c2283785585c1c09d2a6d624038c329e8966) Thanks [@tgfischer](https://github.com/tgfischer)! - A canceled build's check on GitHub is skipped instead of failed, so it no longer blocks merging. A combined check shows skipped when a build was canceled and the rest passed.

- [#739](https://github.com/open-visual-regression/open-visual-regression/pull/739) [`6e0ed81`](https://github.com/open-visual-regression/open-visual-regression/commit/6e0ed8103277260a1d59e3e55ac4562ca52da003) Thanks [@tgfischer](https://github.com/tgfischer)! - **Breaking:** git integrations post GitHub checks, under the same names as the old commit statuses, as the deployment's GitHub App. Access tokens are no longer supported, and stored tokens are deleted.
  - Set up a [GitHub App](https://docs.openvisualregression.com/self-hosting/github-app) with the **Checks: Read and write** permission, and install it on your repositories.
  - If branch protection requires OVR's check from a specific source, change it to the App.
  - Once the upgrade has finished, remove `OVR_GIT_TOKEN_ENCRYPTION_KEY` and `auth.gitTokenEncryptionKey`.

- [#735](https://github.com/open-visual-regression/open-visual-regression/pull/735) [`f7978a3`](https://github.com/open-visual-regression/open-visual-regression/commit/f7978a369d94a0bf1c226a4d0cdeb086f9b17e69) Thanks [@tgfischer](https://github.com/tgfischer)! - Snapshot cards on a build page show a NEW badge when the snapshot had no baseline to compare against.

- [#734](https://github.com/open-visual-regression/open-visual-regression/pull/734) [`2f7dce8`](https://github.com/open-visual-regression/open-visual-regression/commit/2f7dce800370e01bca8da8beef143fae4e28ea44) Thanks [@tgfischer](https://github.com/tgfischer)! - Snapshots with no baseline to compare against are flagged `new`, so you can filter a build's snapshots to them in the app or with `ovr snapshots list --flag new`.

- [#753](https://github.com/open-visual-regression/open-visual-regression/pull/753) [`28ee9c4`](https://github.com/open-visual-regression/open-visual-regression/commit/28ee9c4e77d20ecc2aaf50c0fc4ad263f09406ea) Thanks [@tgfischer](https://github.com/tgfischer)! - The project filter on the builds and snapshots pages has a search field that finds any project in the organization by name, including ones beyond the first 100 it lists.

- [#732](https://github.com/open-visual-regression/open-visual-regression/pull/732) [`e44e868`](https://github.com/open-visual-regression/open-visual-regression/commit/e44e868d69904e015ca74696028d9a6b9b11f1c8) Thanks [@tgfischer](https://github.com/tgfischer)! - Set `reducedMotion: true` in `ovr.config` or a story's `parameters.ovr` to capture with `prefers-reduced-motion: reduce`, so components that honor it no longer differ between captures because of their animations.

- [#731](https://github.com/open-visual-regression/open-visual-regression/pull/731) [`3213be9`](https://github.com/open-visual-regression/open-visual-regression/commit/3213be94e418b84d600ee9d01e1f09700c1c8a24) Thanks [@tgfischer](https://github.com/tgfischer)! - The `ovr_review_votes_total` metric counts approve and reject votes on snapshots, labelled by whether they were cast on one snapshot or a whole build.

- [#730](https://github.com/open-visual-regression/open-visual-regression/pull/730) [`2f353ba`](https://github.com/open-visual-regression/open-visual-regression/commit/2f353baf7cdc7a70e2df112e40b14e0568d162dc) Thanks [@tgfischer](https://github.com/tgfischer)! - The `ovr_snapshots_rebuilt_total` metric counts snapshots rebuilt in an existing build, so you can see how often people recapture snapshots.

### Patch Changes

- [#749](https://github.com/open-visual-regression/open-visual-regression/pull/749) [`f6b781d`](https://github.com/open-visual-regression/open-visual-regression/commit/f6b781db562a75c48db4769b1fda33c122edc135) Thanks [@tgfischer](https://github.com/tgfischer)! - Typing a branch or author's full name in the builds filter lists it first, so it no longer goes missing when many other names contain it.

- [#728](https://github.com/open-visual-regression/open-visual-regression/pull/728) [`a0573e4`](https://github.com/open-visual-regression/open-visual-regression/commit/a0573e4e616a2e55b0adbd7a7ad8b16fdfff5704) Thanks [@tgfischer](https://github.com/tgfischer)! - The new project form starts empty again after you create a project, instead of showing the previous project's name, description, and branch.

- [#748](https://github.com/open-visual-regression/open-visual-regression/pull/748) [`2e84557`](https://github.com/open-visual-regression/open-visual-regression/commit/2e8455749c3405335faf7cb914f6fadb0f84691f) Thanks [@tgfischer](https://github.com/tgfischer)! - Docker images run Node.js 26.15.1, the latest LTS with its security fixes. The worker image now uses this version too, instead of the older Node.js bundled with Playwright.

- [#751](https://github.com/open-visual-regression/open-visual-regression/pull/751) [`72e0c52`](https://github.com/open-visual-regression/open-visual-regression/commit/72e0c52396b4954a3483b40c4da0c8dc9a4ca692) Thanks [@tgfischer](https://github.com/tgfischer)! - The first `docker compose up` on a new database no longer sometimes fails with migrations getting "connection refused", because Postgres now counts as ready only once it accepts network connections.

- [#745](https://github.com/open-visual-regression/open-visual-regression/pull/745) [`03dcfa1`](https://github.com/open-visual-regression/open-visual-regression/commit/03dcfa1ac0b46df7afa82c25b39972b00fa8e415) Thanks [@tgfischer](https://github.com/tgfischer)! - The users page loads more users as you scroll, so organizations with more than 50 users and invitations no longer have everyone after the first 50 missing.

- [#746](https://github.com/open-visual-regression/open-visual-regression/pull/746) [`da1e07f`](https://github.com/open-visual-regression/open-visual-regression/commit/da1e07f961c4ad7f73c427673819fd6a6dc515c8) Thanks [@tgfischer](https://github.com/tgfischer)! - The users page only renders the rows in view, so it stays responsive with thousands of users. Long names and emails are cut off, with the full value shown on hover.
- Updated dependencies [[`9dd35df`](https://github.com/open-visual-regression/open-visual-regression/commit/9dd35df7a567610121a077732036e1e990debc0c), [`c963c22`](https://github.com/open-visual-regression/open-visual-regression/commit/c963c2283785585c1c09d2a6d624038c329e8966), [`f6b781d`](https://github.com/open-visual-regression/open-visual-regression/commit/f6b781db562a75c48db4769b1fda33c122edc135), [`6e0ed81`](https://github.com/open-visual-regression/open-visual-regression/commit/6e0ed8103277260a1d59e3e55ac4562ca52da003), [`f7978a3`](https://github.com/open-visual-regression/open-visual-regression/commit/f7978a369d94a0bf1c226a4d0cdeb086f9b17e69), [`2f7dce8`](https://github.com/open-visual-regression/open-visual-regression/commit/2f7dce800370e01bca8da8beef143fae4e28ea44), [`28ee9c4`](https://github.com/open-visual-regression/open-visual-regression/commit/28ee9c4e77d20ecc2aaf50c0fc4ad263f09406ea), [`e44e868`](https://github.com/open-visual-regression/open-visual-regression/commit/e44e868d69904e015ca74696028d9a6b9b11f1c8), [`3213be9`](https://github.com/open-visual-regression/open-visual-regression/commit/3213be94e418b84d600ee9d01e1f09700c1c8a24), [`2f353ba`](https://github.com/open-visual-regression/open-visual-regression/commit/2f353baf7cdc7a70e2df112e40b14e0568d162dc), [`03dcfa1`](https://github.com/open-visual-regression/open-visual-regression/commit/03dcfa1ac0b46df7afa82c25b39972b00fa8e415)]:
  - @ovr/db@0.4.24
  - @ovr/git-status@0.1.37
  - @ovr/api@0.5.20
  - @ovr/ui@0.1.8
  - @ovr/builds@0.2.30
  - @ovr/reviews@0.1.45
  - @ovr/queue@0.4.14

## 0.35.3

### Patch Changes

- Updated dependencies []:
  - @ovr/ui@0.1.7

## 0.35.2

### Patch Changes

- [#724](https://github.com/open-visual-regression/open-visual-regression/pull/724) [`c24d96c`](https://github.com/open-visual-regression/open-visual-regression/commit/c24d96ce7f43e65c0a7aaa0a5286e87f5d9bc0a0) Thanks [@tgfischer](https://github.com/tgfischer)! - Opening a snapshot captured before 0.35.1 no longer fails with "Input buffer has corrupt header" when its image has a color profile or other metadata.

## 0.35.1

### Patch Changes

- [#718](https://github.com/open-visual-regression/open-visual-regression/pull/718) [`f8140cb`](https://github.com/open-visual-regression/open-visual-regression/commit/f8140cb8a52fffe2e6650cdeacaf0af618bccc15) Thanks [@tgfischer](https://github.com/tgfischer)! - Changing `deviceScaleFactor` no longer marks every snapshot as changed. Snapshots are compared against baselines taken at another scale at the lower of the two scales, so only real changes are highlighted.

- [#719](https://github.com/open-visual-regression/open-visual-regression/pull/719) [`23333d5`](https://github.com/open-visual-regression/open-visual-regression/commit/23333d503492146439b65d4f34551266f36ac959) Thanks [@tgfischer](https://github.com/tgfischer)! - Upgrading runs a migration that adds `image_width` and `image_height` columns to snapshots. Existing rows start empty.

- [#721](https://github.com/open-visual-regression/open-visual-regression/pull/721) [`ba9518f`](https://github.com/open-visual-regression/open-visual-regression/commit/ba9518f1f615e2b61be323d074ff5bbf00c2fe9b) Thanks [@tgfischer](https://github.com/tgfischer)! - Snapshots on iPhone and iPad no longer appear shrunk after moving to the next or previous snapshot. The snapshot API also returns each image's pixel `imageWidth` and `imageHeight`.
- Updated dependencies [[`f8140cb`](https://github.com/open-visual-regression/open-visual-regression/commit/f8140cb8a52fffe2e6650cdeacaf0af618bccc15), [`23333d5`](https://github.com/open-visual-regression/open-visual-regression/commit/23333d503492146439b65d4f34551266f36ac959), [`ba9518f`](https://github.com/open-visual-regression/open-visual-regression/commit/ba9518f1f615e2b61be323d074ff5bbf00c2fe9b)]:
  - @ovr/db@0.4.23
  - @ovr/api@0.5.19
  - @ovr/storage@0.1.4
  - @ovr/builds@0.2.29
  - @ovr/git-status@0.1.36
  - @ovr/queue@0.4.13
  - @ovr/reviews@0.1.44
  - @ovr/ui@0.1.7

## 0.35.0

### Minor Changes

- [#712](https://github.com/open-visual-regression/open-visual-regression/pull/712) [`232f85e`](https://github.com/open-visual-regression/open-visual-regression/commit/232f85ea32bf3d573c2ee8beecb1e7940a3659b9) Thanks [@tgfischer](https://github.com/tgfischer)! - Build and snapshot breadcrumbs include the build's commit, which links to every build for that commit, the same page the combined status check opens.

- [#711](https://github.com/open-visual-regression/open-visual-regression/pull/711) [`c36ae3c`](https://github.com/open-visual-regression/open-visual-regression/commit/c36ae3c5a448c11b0c30ae287296b8052dbce351) Thanks [@tgfischer](https://github.com/tgfischer)! - Set `deviceScaleFactor` in `ovr.config.ts` (1 to 3) for sharper snapshots, shown at the same size in the snapshot viewer. Changing it changes every snapshot once.

### Patch Changes

- [#708](https://github.com/open-visual-regression/open-visual-regression/pull/708) [`6ee8ad0`](https://github.com/open-visual-regression/open-visual-regression/commit/6ee8ad0754a39979560a7deaf1dd0c5c4aeec400) Thanks [@tgfischer](https://github.com/tgfischer)! - Upgrading runs a migration that adds a `device_scale_factor` column to snapshots and build settings. Existing rows get `1`.

- [#702](https://github.com/open-visual-regression/open-visual-regression/pull/702) [`93e9cde`](https://github.com/open-visual-regression/open-visual-regression/commit/93e9cdef9a041c266e67d9ff5cd52439e2cb4c62) Thanks [@tgfischer](https://github.com/tgfischer)! - `--only-affected` counts only your branch's own changes, so commits merged to the main branch since its last build no longer capture extra stories. Those commits can still show up as diffs until the main branch builds again.
- Updated dependencies [[`6ee8ad0`](https://github.com/open-visual-regression/open-visual-regression/commit/6ee8ad0754a39979560a7deaf1dd0c5c4aeec400), [`c36ae3c`](https://github.com/open-visual-regression/open-visual-regression/commit/c36ae3c5a448c11b0c30ae287296b8052dbce351), [`93e9cde`](https://github.com/open-visual-regression/open-visual-regression/commit/93e9cdef9a041c266e67d9ff5cd52439e2cb4c62)]:
  - @ovr/db@0.4.22
  - @ovr/api@0.5.18
  - @ovr/builds@0.2.28
  - @ovr/queue@0.4.12
  - @ovr/git-status@0.1.35
  - @ovr/reviews@0.1.43
  - @ovr/ui@0.1.7

## 0.34.0

### Minor Changes

- [#698](https://github.com/open-visual-regression/open-visual-regression/pull/698) [`6e66cf1`](https://github.com/open-visual-regression/open-visual-regression/commit/6e66cf19b1f037ae0d0310d29329e76cbe6a934e) Thanks [@tgfischer](https://github.com/tgfischer)! - On the current baseline build, **view storybook** and **view story** open the stable baseline Storybook link, so story links copied from there keep following the baseline.

- [#697](https://github.com/open-visual-regression/open-visual-regression/pull/697) [`54e9ad9`](https://github.com/open-visual-regression/open-visual-regression/commit/54e9ad92f92e4da8c19ad8f54315f3a66f476ab8) Thanks [@tgfischer](https://github.com/tgfischer)! - The baseline Storybook link serves the baseline's Storybook at its own address instead of redirecting to the build, so story links copied from it keep following the baseline.

### Patch Changes

- Updated dependencies [[`54e9ad9`](https://github.com/open-visual-regression/open-visual-regression/commit/54e9ad92f92e4da8c19ad8f54315f3a66f476ab8)]:
  - @ovr/api@0.5.17
  - @ovr/builds@0.2.27
  - @ovr/reviews@0.1.42
  - @ovr/git-status@0.1.34

## 0.33.0

### Minor Changes

- [#690](https://github.com/open-visual-regression/open-visual-regression/pull/690) [`4e4f175`](https://github.com/open-visual-regression/open-visual-regression/commit/4e4f175036e239ca6a64c7438db0580481432f76) Thanks [@tgfischer](https://github.com/tgfischer)! - When any snapshots are flaky, the overview page lists them in a carousel you can page through with the arrow buttons, the arrow keys, or by swiping.

- [#691](https://github.com/open-visual-regression/open-visual-regression/pull/691) [`0565822`](https://github.com/open-visual-regression/open-visual-regression/commit/056582236a36e9e1ed674d4bfaf502d30259c56e) Thanks [@tgfischer](https://github.com/tgfischer)! - When any snapshots have warnings, the overview page lists them in a carousel too.

### Patch Changes

- [#683](https://github.com/open-visual-regression/open-visual-regression/pull/683) [`5fab531`](https://github.com/open-visual-regression/open-visual-regression/commit/5fab531775e1c82453910c5a136d90ba9b2c6041) Thanks [@tgfischer](https://github.com/tgfischer)! - The danger zone placeholder on the project settings page no longer spills past its card on narrow screens while the page loads.

- [#693](https://github.com/open-visual-regression/open-visual-regression/pull/693) [`17f0aef`](https://github.com/open-visual-regression/open-visual-regression/commit/17f0aefcf5ea5f2c8293e0e8624b81b8ec7adfe2) Thanks [@tgfischer](https://github.com/tgfischer)! - Flaky detection remembers each flaky screenshot's most recent change. This adds a migration, and screenshots that are already flagged pick it up on the next detection run.

- [#696](https://github.com/open-visual-regression/open-visual-regression/pull/696) [`509a80b`](https://github.com/open-visual-regression/open-visual-regression/commit/509a80bb388ce8305e80b351cf15cd4dea72932a) Thanks [@tgfischer](https://github.com/tgfischer)! - Creating your first access token no longer closes the dialog a moment after it opens, so the token, shown only once, stays on screen until you dismiss it.

- [#695](https://github.com/open-visual-regression/open-visual-regression/pull/695) [`2ad38c5`](https://github.com/open-visual-regression/open-visual-regression/commit/2ad38c5ac2944b8665d0aad414812a177cd3a323) Thanks [@tgfischer](https://github.com/tgfischer)! - Going back to a snapshot you just approved or rejected lets you change your vote again, instead of leaving the other button disabled until you reload the page.
- Updated dependencies [[`17f0aef`](https://github.com/open-visual-regression/open-visual-regression/commit/17f0aefcf5ea5f2c8293e0e8624b81b8ec7adfe2), [`4e4f175`](https://github.com/open-visual-regression/open-visual-regression/commit/4e4f175036e239ca6a64c7438db0580481432f76)]:
  - @ovr/db@0.4.21
  - @ovr/ui@0.1.7
  - @ovr/builds@0.2.26
  - @ovr/git-status@0.1.34
  - @ovr/queue@0.4.11
  - @ovr/reviews@0.1.41

## 0.32.0

### Minor Changes

- [#655](https://github.com/open-visual-regression/open-visual-regression/pull/655) [`f603814`](https://github.com/open-visual-regression/open-visual-regression/commit/f60381443210b09c406f9a1a8e9ad0f38a2f337f) Thanks [@tgfischer](https://github.com/tgfischer)! - Projects can report to one combined status check per commit, instead of posting their own. Add `ovr commits finalize --commit <sha>` after CI's uploads first, then switch on **combined status check** in each project's settings and require the new `Open Visual Regression` check in branch protection.

  A build with no changes and one with changes within its threshold now both post "no visible changes".

### Patch Changes

- [#649](https://github.com/open-visual-regression/open-visual-regression/pull/649) [`33ba91d`](https://github.com/open-visual-regression/open-visual-regression/commit/33ba91d443e421b162cf935ca13b0581b6a27282) Thanks [@tgfischer](https://github.com/tgfischer)! - Upgrading adds a table, a column on projects and builds, and an index on each build's commit, in preparation for one combined status check per commit. The index builds without blocking uploads.

- [#682](https://github.com/open-visual-regression/open-visual-regression/pull/682) [`922055b`](https://github.com/open-visual-regression/open-visual-regression/commit/922055b404590ec04762b8af5993f0ee42082c75) Thanks [@tgfischer](https://github.com/tgfischer)! - **Reload page between screenshots** no longer reloads when only the viewport changes, and clears cookies and storage instead, so captures take about as long as they did before reloading was added.
- Updated dependencies [[`f603814`](https://github.com/open-visual-regression/open-visual-regression/commit/f60381443210b09c406f9a1a8e9ad0f38a2f337f), [`33ba91d`](https://github.com/open-visual-regression/open-visual-regression/commit/33ba91d443e421b162cf935ca13b0581b6a27282), [`922055b`](https://github.com/open-visual-regression/open-visual-regression/commit/922055b404590ec04762b8af5993f0ee42082c75)]:
  - @ovr/git-status@0.1.33
  - @ovr/builds@0.2.25
  - @ovr/queue@0.4.10
  - @ovr/api@0.5.16
  - @ovr/db@0.4.20
  - @ovr/ui@0.1.6
  - @ovr/reviews@0.1.40

## 0.31.0

### Minor Changes

- [#673](https://github.com/open-visual-regression/open-visual-regression/pull/673) [`d408f09`](https://github.com/open-visual-regression/open-visual-regression/commit/d408f09f15e0bc37f2a8e75a9c26ebd4b3601647) Thanks [@tgfischer](https://github.com/tgfischer)! - Database queries time out after 60 seconds by default, so web and worker recover from a database outage. `DATABASE_*` variables change the timeouts and pool size; `0` turns a timeout off.

- [#676](https://github.com/open-visual-regression/open-visual-regression/pull/676) [`161e8f4`](https://github.com/open-visual-regression/open-visual-regression/commit/161e8f42450600a6069b4f887a812f84987b0657) Thanks [@tgfischer](https://github.com/tgfischer)! - Projects can turn off **reload page between screenshots** in their settings to capture about a third faster, at the risk of one story's state changing the next story's snapshot.

### Patch Changes

- [#671](https://github.com/open-visual-regression/open-visual-regression/pull/671) [`2bc1a67`](https://github.com/open-visual-regression/open-visual-regression/commit/2bc1a6736b7c5f527504b63bbaaa5a042ab04331) Thanks [@tgfischer](https://github.com/tgfischer)! - Web and worker no longer crash when the database closes a connection that is in use. The request or job fails, and the next one gets a working connection.

- [#670](https://github.com/open-visual-regression/open-visual-regression/pull/670) [`59fbd02`](https://github.com/open-visual-regression/open-visual-regression/commit/59fbd02ed31bf2ec8c48d50896278da7a5026f1f) Thanks [@tgfischer](https://github.com/tgfischer)! - The diff highlight stays on the change when a snapshot's size is misread, such as after approving and moving to the next snapshot on a phone, instead of covering the wrong area until a reload.

- [#672](https://github.com/open-visual-regression/open-visual-regression/pull/672) [`37bcf39`](https://github.com/open-visual-regression/open-visual-regression/commit/37bcf39fc265fe860ae89899551668277226ba5c) Thanks [@tgfischer](https://github.com/tgfischer)! - Migrations no longer fail when `DATABASE_URL` sets `statement_timeout`, `query_timeout` or `options=-c statement_timeout=…`, so a long migration such as building an index can finish.

- [#606](https://github.com/open-visual-regression/open-visual-regression/pull/606) [`b07b1d3`](https://github.com/open-visual-regression/open-visual-regression/commit/b07b1d32db093c350d89ee80d50e2d0889da8351) Thanks [@tgfischer](https://github.com/tgfischer)! - Storybook reloads before each snapshot, at the snapshot's viewport and with cookies and storage cleared, so a story no longer picks up mocks or state from the story captured before it. Captures take longer, and affected snapshots may change once.

- [#680](https://github.com/open-visual-regression/open-visual-regression/pull/680) [`d54cd62`](https://github.com/open-visual-regression/open-visual-regression/commit/d54cd62dd192f0c8584770c6a5cf2ba1d90232f5) Thanks [@tgfischer](https://github.com/tgfischer)! - The web app opens one database connection pool per process instead of three, so `DATABASE_POOL_MAX` caps the whole process and the `ovr_db_pool_*` metrics show the pool that serves requests.
- Updated dependencies [[`2bc1a67`](https://github.com/open-visual-regression/open-visual-regression/commit/2bc1a6736b7c5f527504b63bbaaa5a042ab04331), [`d408f09`](https://github.com/open-visual-regression/open-visual-regression/commit/d408f09f15e0bc37f2a8e75a9c26ebd4b3601647), [`37bcf39`](https://github.com/open-visual-regression/open-visual-regression/commit/37bcf39fc265fe860ae89899551668277226ba5c), [`161e8f4`](https://github.com/open-visual-regression/open-visual-regression/commit/161e8f42450600a6069b4f887a812f84987b0657), [`d54cd62`](https://github.com/open-visual-regression/open-visual-regression/commit/d54cd62dd192f0c8584770c6a5cf2ba1d90232f5)]:
  - @ovr/db@0.4.19
  - @ovr/api@0.5.15
  - @ovr/ui@0.1.6
  - @ovr/builds@0.2.24
  - @ovr/git-status@0.1.32
  - @ovr/queue@0.4.9
  - @ovr/reviews@0.1.39

## 0.30.0

### Minor Changes

- [#661](https://github.com/open-visual-regression/open-visual-regression/pull/661) [`dd4a79e`](https://github.com/open-visual-regression/open-visual-regression/commit/dd4a79e4eb84ee145f5bd9dfd5d0d09f997ad895) Thanks [@tgfischer](https://github.com/tgfischer)! - Admins can create organization API keys under **Settings → Organization**. One key uploads to any project, so CI needs one secret. Name the project with `project` in `ovr.config` or `--project`.

- [#664](https://github.com/open-visual-regression/open-visual-regression/pull/664) [`138e3e6`](https://github.com/open-visual-regression/open-visual-regression/commit/138e3e63294ba3ae9b2138bc340ac3690bd5bede) Thanks [@tgfischer](https://github.com/tgfischer)! - **Breaking:** CI jobs can no longer upload with their OIDC token, and `OVR_TRUSTED_ISSUERS` (Helm: `auth.trustedIssuers`) is removed. Upload with an organization API key instead.

### Patch Changes

- [#658](https://github.com/open-visual-regression/open-visual-regression/pull/658) [`c4f80c5`](https://github.com/open-visual-regression/open-visual-regression/commit/c4f80c5772275f448a8f25b350d29114d3fa440c) Thanks [@tgfischer](https://github.com/tgfischer)! - The build and snapshot not-found pages link to the builds list instead of the project page.

- [#620](https://github.com/open-visual-regression/open-visual-regression/pull/620) [`bcda299`](https://github.com/open-visual-regression/open-visual-regression/commit/bcda299d2ae214c9c46976aa8507491ac254bcb4) Thanks [@tgfischer](https://github.com/tgfischer)! - Rebuilding a main-branch build no longer marks every snapshot unchanged. Snapshots the original build auto-approved are auto-approved again.

- [#665](https://github.com/open-visual-regression/open-visual-regression/pull/665) [`fab865a`](https://github.com/open-visual-regression/open-visual-regression/commit/fab865a05afbc5fc22ada4c3580c92f6ae76928e) Thanks [@tgfischer](https://github.com/tgfischer)! - The web app runs on Next.js 16.5.0.

- [#668](https://github.com/open-visual-regression/open-visual-regression/pull/668) [`4f4b826`](https://github.com/open-visual-regression/open-visual-regression/commit/4f4b826c1f0d5463758567b27cfc1e1467debd94) Thanks [@tgfischer](https://github.com/tgfischer)! - Going back to a list you scrolled right after the page loaded returns you to where you left off instead of losing your place.
- Updated dependencies [[`bcda299`](https://github.com/open-visual-regression/open-visual-regression/commit/bcda299d2ae214c9c46976aa8507491ac254bcb4), [`dd4a79e`](https://github.com/open-visual-regression/open-visual-regression/commit/dd4a79e4eb84ee145f5bd9dfd5d0d09f997ad895), [`138e3e6`](https://github.com/open-visual-regression/open-visual-regression/commit/138e3e63294ba3ae9b2138bc340ac3690bd5bede)]:
  - @ovr/reviews@0.1.38
  - @ovr/api@0.5.14
  - @ovr/db@0.4.18
  - @ovr/builds@0.2.23
  - @ovr/ui@0.1.6
  - @ovr/git-status@0.1.31
  - @ovr/queue@0.4.8

## 0.29.0

### Minor Changes

- [#633](https://github.com/open-visual-regression/open-visual-regression/pull/633) [`eb05f42`](https://github.com/open-visual-regression/open-visual-regression/commit/eb05f422834ad8df0c7c3338bd51ef8279c06a71) Thanks [@tgfischer](https://github.com/tgfischer)! - CI jobs can upload without an API key: set `OVR_TRUSTED_ISSUERS` (Helm: `auth.trustedIssuers`), give GitHub Actions jobs `id-token: write`, and set `project` in `ovr.config`. See [Trusted issuers](https://docs.openvisualregression.com/self-hosting/trusted-issuers).

### Patch Changes

- [#646](https://github.com/open-visual-regression/open-visual-regression/pull/646) [`861c770`](https://github.com/open-visual-regression/open-visual-regression/commit/861c770cd08994b1acfd8067ed32e94110147afe) Thanks [@tgfischer](https://github.com/tgfischer)! - The announcement banner's message error sits directly under the text box, next to the character count, instead of on its own line below it.

- [#630](https://github.com/open-visual-regression/open-visual-regression/pull/630) [`47f2f1b`](https://github.com/open-visual-regression/open-visual-regression/commit/47f2f1bf7558f1837c52532e003621b655eee932) Thanks [@tgfischer](https://github.com/tgfischer)! - Deleting a user no longer deletes the builds uploaded with their API keys or the baselines they approved, and those API keys keep uploading instead of failing.

- [#631](https://github.com/open-visual-regression/open-visual-regression/pull/631) [`80b9953`](https://github.com/open-visual-regression/open-visual-regression/commit/80b99539bf56c05bda76e7efd44bcbd7beac19c3) Thanks [@tgfischer](https://github.com/tgfischer)! - Upgrading adds a column to the builds table, in preparation for uploading builds from CI without an API key. The migration doesn't rewrite existing rows.
- Updated dependencies [[`47f2f1b`](https://github.com/open-visual-regression/open-visual-regression/commit/47f2f1bf7558f1837c52532e003621b655eee932), [`80b9953`](https://github.com/open-visual-regression/open-visual-regression/commit/80b99539bf56c05bda76e7efd44bcbd7beac19c3), [`eb05f42`](https://github.com/open-visual-regression/open-visual-regression/commit/eb05f422834ad8df0c7c3338bd51ef8279c06a71)]:
  - @ovr/db@0.4.17
  - @ovr/builds@0.2.22
  - @ovr/reviews@0.1.37
  - @ovr/api@0.5.13
  - @ovr/git-status@0.1.30
  - @ovr/queue@0.4.7
  - @ovr/ui@0.1.6

## 0.28.0

### Minor Changes

- [#638](https://github.com/open-visual-regression/open-visual-regression/pull/638) [`95ba77d`](https://github.com/open-visual-regression/open-visual-regression/commit/95ba77d4920f66731b01f7fdb9c25a13cd44b6d7) Thanks [@tgfischer](https://github.com/tgfischer)! - Admins can show a banner above the navigation bar to everyone who's signed in, with inline links like `[#ops](https://...)`, under **Settings → Organization**.

- [#642](https://github.com/open-visual-regression/open-visual-regression/pull/642) [`af99b1b`](https://github.com/open-visual-regression/open-visual-regression/commit/af99b1bc38821be0724272761d8e895a174ab0cf) Thanks [@tgfischer](https://github.com/tgfischer)! - **smart (beta)** diffs outline each element that changed, using a layout captures now store beside each screenshot. Set `OVR_DIFF_ENGINE=image` to keep the previous smart highlight.

- [#623](https://github.com/open-visual-regression/open-visual-regression/pull/623) [`a422f44`](https://github.com/open-visual-regression/open-visual-regression/commit/a422f44c0f1627539381040d76bb550dd34f4a09) Thanks [@tgfischer](https://github.com/tgfischer)! - Diffs tint removed or changed content red on the baseline and added or changed content green on the new snapshot, so moved content and changed spacing read like a code diff. Diffs from before the upgrade keep one overlay.

- [#644](https://github.com/open-visual-regression/open-visual-regression/pull/644) [`5cc2456`](https://github.com/open-visual-regression/open-visual-regression/commit/5cc24567bde9fc39c9b8bf9de102f2b395539ca2) Thanks [@tgfischer](https://github.com/tgfischer)! - Commit statuses stay pending, instead of failing, while a build's visual changes wait for review. Rejected changes still fail the status, and a required status still blocks merging.

### Patch Changes

- [#645](https://github.com/open-visual-regression/open-visual-regression/pull/645) [`51a1e36`](https://github.com/open-visual-regression/open-visual-regression/commit/51a1e3654df378bf5b7ef17324ec9d859913937f) Thanks [@tgfischer](https://github.com/tgfischer)! - Opening a build or snapshot that no longer exists, such as one deleted after the project's retention period, now explains it may have expired instead of showing a generic "Not found" page.

- [#629](https://github.com/open-visual-regression/open-visual-regression/pull/629) [`3e11bb0`](https://github.com/open-visual-regression/open-visual-regression/commit/3e11bb01c2fdfd2b067e273a23c8322a78e65dd4) Thanks [@tgfischer](https://github.com/tgfischer)! - Deleting a user no longer deletes the projects they created, along with every build in them. The projects stay, with no creator.
- Updated dependencies [[`95ba77d`](https://github.com/open-visual-regression/open-visual-regression/commit/95ba77d4920f66731b01f7fdb9c25a13cd44b6d7), [`af99b1b`](https://github.com/open-visual-regression/open-visual-regression/commit/af99b1bc38821be0724272761d8e895a174ab0cf), [`a422f44`](https://github.com/open-visual-regression/open-visual-regression/commit/a422f44c0f1627539381040d76bb550dd34f4a09), [`5cc2456`](https://github.com/open-visual-regression/open-visual-regression/commit/5cc24567bde9fc39c9b8bf9de102f2b395539ca2), [`3e11bb0`](https://github.com/open-visual-regression/open-visual-regression/commit/3e11bb01c2fdfd2b067e273a23c8322a78e65dd4)]:
  - @ovr/api@0.5.12
  - @ovr/db@0.4.16
  - @ovr/ui@0.1.6
  - @ovr/git-status@0.1.29
  - @ovr/builds@0.2.21
  - @ovr/reviews@0.1.36
  - @ovr/queue@0.4.6

## 0.27.0

### Minor Changes

- [#617](https://github.com/open-visual-regression/open-visual-regression/pull/617) [`a82d0ec`](https://github.com/open-visual-regression/open-visual-regression/commit/a82d0ec010544b066ba0abb18a59745690e73645) Thanks [@tgfischer](https://github.com/tgfischer)! - Diff images tint each area that changed instead of painting individual pixels red, so text that moved or changed stays readable under the highlight.

- [#626](https://github.com/open-visual-regression/open-visual-regression/pull/626) [`a745cf6`](https://github.com/open-visual-regression/open-visual-regression/commit/a745cf65ead7cadfbe67da35d652dda0384fff24) Thanks [@tgfischer](https://github.com/tgfischer)! - The Helm chart can add your own labels to pods with `podLabels` (or `web.podLabels`, `worker.podLabels`, `migrate.podLabels`), and to every resource it creates with `commonLabels`.

### Patch Changes

- [#621](https://github.com/open-visual-regression/open-visual-regression/pull/621) [`89b938f`](https://github.com/open-visual-regression/open-visual-regression/commit/89b938f07ab0358db90702b46a3d1c115601103e) Thanks [@tgfischer](https://github.com/tgfischer)! - Diff images use the **exact** highlight by default. **smart** is now labeled beta in **Settings → Builds**.

- [#616](https://github.com/open-visual-regression/open-visual-regression/pull/616) [`565bff6`](https://github.com/open-visual-regression/open-visual-regression/commit/565bff6b7fd39fe42f387d8d442e51f5a322921a) Thanks [@tgfischer](https://github.com/tgfischer)! - Diff images highlight content that moved because the spacing above it changed, like a margin that shrank, instead of showing a red bar at the bottom of the screenshot.
- Updated dependencies [[`89b938f`](https://github.com/open-visual-regression/open-visual-regression/commit/89b938f07ab0358db90702b46a3d1c115601103e)]:
  - @ovr/api@0.5.11
  - @ovr/builds@0.2.20
  - @ovr/reviews@0.1.35

## 0.26.0

### Minor Changes

- [#589](https://github.com/open-visual-regression/open-visual-regression/pull/589) [`3afcaea`](https://github.com/open-visual-regression/open-visual-regression/commit/3afcaeaad55b57de120525e896376edf6fdba27a) Thanks [@tgfischer](https://github.com/tgfischer)! - Diff images now highlight only what changed. Content pushed down or sideways by a change is no longer painted red.

- [#589](https://github.com/open-visual-regression/open-visual-regression/pull/589) [`3afcaea`](https://github.com/open-visual-regression/open-visual-regression/commit/3afcaeaad55b57de120525e896376edf6fdba27a) Thanks [@tgfischer](https://github.com/tgfischer)! - Admins can choose how diff images highlight changes under **Settings → Builds**. Pick **exact** to highlight every changed pixel, as before.

### Patch Changes

- [#611](https://github.com/open-visual-regression/open-visual-regression/pull/611) [`a65ec49`](https://github.com/open-visual-regression/open-visual-regression/commit/a65ec495525e2a33f06a0034e693b5924a3e1a49) Thanks [@tgfischer](https://github.com/tgfischer)! - The project filter on the builds page now comes last, after status, branch, author, and commit.

- [#609](https://github.com/open-visual-regression/open-visual-regression/pull/609) [`a595146`](https://github.com/open-visual-regression/open-visual-regression/commit/a5951469d4cba901ffe86b3ba663c242c9d51ee4) Thanks [@tgfischer](https://github.com/tgfischer)! - Checking whether a build has finished, and loading the build and snapshot pages, no longer scan every diff ever recorded, so the web UI stays responsive while many workers run large builds.

- [#613](https://github.com/open-visual-regression/open-visual-regression/pull/613) [`1ba9b95`](https://github.com/open-visual-regression/open-visual-regression/commit/1ba9b95574a1e7c562f9a1ba9f83ac4f43bf08e7) Thanks [@tgfischer](https://github.com/tgfischer)! - A migration copies the flaky detection settings and their last run time from `job_settings` into new `settings` and `job_state` tables. The settings stay as they were, and `job_settings` is dropped in a later release.

- [#610](https://github.com/open-visual-regression/open-visual-regression/pull/610) [`be61ded`](https://github.com/open-visual-regression/open-visual-regression/commit/be61ded19fa7cc5fd6f05bf80212119a632900e7) Thanks [@tgfischer](https://github.com/tgfischer)! - Snapshot panes on the snapshot page now fill the page height while their images load, instead of starting short and jumping taller once the images arrive.
- Updated dependencies [[`3afcaea`](https://github.com/open-visual-regression/open-visual-regression/commit/3afcaeaad55b57de120525e896376edf6fdba27a), [`a595146`](https://github.com/open-visual-regression/open-visual-regression/commit/a5951469d4cba901ffe86b3ba663c242c9d51ee4), [`822d673`](https://github.com/open-visual-regression/open-visual-regression/commit/822d673580a88151e869b38dc22106bc41147e1f), [`1ba9b95`](https://github.com/open-visual-regression/open-visual-regression/commit/1ba9b95574a1e7c562f9a1ba9f83ac4f43bf08e7)]:
  - @ovr/api@0.5.10
  - @ovr/db@0.4.15
  - @ovr/builds@0.2.19
  - @ovr/reviews@0.1.34
  - @ovr/git-status@0.1.28
  - @ovr/queue@0.4.5

## 0.25.1

### Patch Changes

- [#603](https://github.com/open-visual-regression/open-visual-regression/pull/603) [`26e7685`](https://github.com/open-visual-regression/open-visual-regression/commit/26e7685d5cb19d51c74e665d1b8c0ff4034e1def) Thanks [@tgfischer](https://github.com/tgfischer)! - Comparing snapshots against their baseline is several times faster, so large builds clear the review queue sooner. Diff images are also smaller.

## 0.25.0

### Minor Changes

- [#596](https://github.com/open-visual-regression/open-visual-regression/pull/596) [`4690df1`](https://github.com/open-visual-regression/open-visual-regression/commit/4690df1c69f03c4a8d6b73c287d1b04e1b8caaab) Thanks [@tgfischer](https://github.com/tgfischer)! - `ovr_snapshots_captured_total` counts snapshots whose page failed, such as a failing interaction, as `render_error` instead of `success`, and `ovr_diffs_compared_total` counts diffs skipped for that reason as `render_error` instead of `error`. Worker logs include the failure's kind and message, and log render timeouts as warnings.

### Patch Changes

- [#600](https://github.com/open-visual-regression/open-visual-regression/pull/600) [`3d0c22f`](https://github.com/open-visual-regression/open-visual-regression/commit/3d0c22f54cf50ebb761dc629334ae9f09c3f604d) Thanks [@tgfischer](https://github.com/tgfischer)! - The build page header now links to the build's commit with a "view commit" link next to "view pull request", in place of the short commit hash. On small screens it is in the actions menu.

- [#601](https://github.com/open-visual-regression/open-visual-regression/pull/601) [`89ed2a5`](https://github.com/open-visual-regression/open-visual-regression/commit/89ed2a5a8531b77eb273e53aa206903b22455f69) Thanks [@tgfischer](https://github.com/tgfischer)! - Changing your vote on a snapshot shows the new vote right away, instead of briefly showing the old one until the page refreshes.

- [#594](https://github.com/open-visual-regression/open-visual-regression/pull/594) [`2ae3015`](https://github.com/open-visual-regression/open-visual-regression/commit/2ae3015eebfe913bcfe8cbdb8e3ee150032e9486) Thanks [@tgfischer](https://github.com/tgfischer)! - Logs now show the level as a name, such as `"level":"error"`, instead of a number such as `"level":50`. Log tools such as Datadog can now read the severity.

- [#599](https://github.com/open-visual-regression/open-visual-regression/pull/599) [`e68386b`](https://github.com/open-visual-regression/open-visual-regression/commit/e68386b8ceeb6e136942a86aa377575222e18087) Thanks [@tgfischer](https://github.com/tgfischer)! - The snapshot page's right sidebar and diff toggle no longer stay as you left them after you reload the page or open it fresh. They still carry over as you move between snapshots.

- [#595](https://github.com/open-visual-regression/open-visual-regression/pull/595) [`d586b8f`](https://github.com/open-visual-regression/open-visual-regression/commit/d586b8f8a34e8aa3d4d3a43a59be42ad9e5faa91) Thanks [@tgfischer](https://github.com/tgfischer)! - Snapshot pages from an outdated build show a "view latest build" link, since that build's snapshots can no longer be reviewed or rebuilt.

- [#597](https://github.com/open-visual-regression/open-visual-regression/pull/597) [`0b4b574`](https://github.com/open-visual-regression/open-visual-regression/commit/0b4b574f4d0c58b176e6eb280c4f6af0eee7da48) Thanks [@tgfischer](https://github.com/tgfischer)! - The **view baseline** button links to the project's stable baseline URL, so a copied or bookmarked link keeps opening the current baseline build.
- Updated dependencies [[`2ae3015`](https://github.com/open-visual-regression/open-visual-regression/commit/2ae3015eebfe913bcfe8cbdb8e3ee150032e9486)]:
  - @ovr/logger@0.1.1
  - @ovr/builds@0.2.18
  - @ovr/db@0.4.14
  - @ovr/git-status@0.1.27
  - @ovr/metrics@0.1.2
  - @ovr/queue@0.4.4
  - @ovr/reviews@0.1.33
  - @ovr/storage@0.1.3

## 0.24.0

### Minor Changes

- [#582](https://github.com/open-visual-regression/open-visual-regression/pull/582) [`4b8afb7`](https://github.com/open-visual-regression/open-visual-regression/commit/4b8afb7189428a7e5273159c3f78c19b8505dd9e) Thanks [@tgfischer](https://github.com/tgfischer)! - The build page links to the build's pull request when the project has a git integration.

- [#586](https://github.com/open-visual-regression/open-visual-regression/pull/586) [`83feb05`](https://github.com/open-visual-regression/open-visual-regression/commit/83feb05284df2c3f9784c66cd72d77cfc06def7f) Thanks [@tgfischer](https://github.com/tgfischer)! - You can now filter the builds page by project.

### Patch Changes

- [#587](https://github.com/open-visual-regression/open-visual-regression/pull/587) [`cf58db2`](https://github.com/open-visual-regression/open-visual-regression/commit/cf58db28eff101d3ce1c4d8e0a0617d4b9a6a7cb) Thanks [@tgfischer](https://github.com/tgfischer)! - The commit filter always shows the short commit sha. A selected commit no longer appears as the full 40-character sha after searching for another commit, or on the filter button.

- [#585](https://github.com/open-visual-regression/open-visual-regression/pull/585) [`40b4027`](https://github.com/open-visual-regression/open-visual-regression/commit/40b4027edec0188af7f226d7962597ef819e7ca0) Thanks [@tgfischer](https://github.com/tgfischer)! - Tall snapshots on the snapshot page now fill the pane's width instead of shrinking to fit the window height.

- [#571](https://github.com/open-visual-regression/open-visual-regression/pull/571) [`b303a58`](https://github.com/open-visual-regression/open-visual-regression/commit/b303a58b480dbe1504ad71d33b2c04fdbb3a7d9a) Thanks [@tgfischer](https://github.com/tgfischer)! - The "no snapshots on main yet" message in the snapshot sidebar's history tab now uses the same text size as the empty messages in the logs and reviews tabs.

- [#570](https://github.com/open-visual-regression/open-visual-regression/pull/570) [`c7d0164`](https://github.com/open-visual-regression/open-visual-regression/commit/c7d0164c15f6be5a2ddb0e79d2ad1d9ba4fbdfd5) Thanks [@tgfischer](https://github.com/tgfischer)! - Approving or rejecting a snapshot you've already voted on keeps you on that snapshot instead of jumping to the next one, so changing your vote no longer moves you along the queue.

- [#577](https://github.com/open-visual-regression/open-visual-regression/pull/577) [`a91cb9c`](https://github.com/open-visual-regression/open-visual-regression/commit/a91cb9c3daf24514c35ebc100c6660ef0db9e8fe) Thanks [@tgfischer](https://github.com/tgfischer)! - Pages no longer fail with "encountered the unstable value `Date.now()` while prerendering" when signing in through a trusted proxy with `OVR_AUTH_PROXY_JWKS_URL`.
- Updated dependencies [[`80bab2d`](https://github.com/open-visual-regression/open-visual-regression/commit/80bab2d587d816b11e9d15c080c1ffc815cf5c78)]:
  - @ovr/api@0.5.9
  - @ovr/builds@0.2.17
  - @ovr/db@0.4.13
  - @ovr/git-status@0.1.26
  - @ovr/ui@0.1.5
  - @ovr/reviews@0.1.32
  - @ovr/queue@0.4.3

## 0.23.0

### Minor Changes

- [#535](https://github.com/open-visual-regression/open-visual-regression/pull/535) [`f2cdf08`](https://github.com/open-visual-regression/open-visual-regression/commit/f2cdf089f02bb377005b06d6780c0db7ec97e9ad) Thanks [@tgfischer](https://github.com/tgfischer)! - Personal access tokens can be allowed to cancel and rebuild builds and snapshots. Pick the permission when creating the token; existing tokens stay read-only.

- [#536](https://github.com/open-visual-regression/open-visual-regression/pull/536) [`0d071e2`](https://github.com/open-visual-regression/open-visual-regression/commit/0d071e2c5e1b551d534b949562a6df00efaf0e84) Thanks [@tgfischer](https://github.com/tgfischer)! - Personal access tokens can be allowed to approve and reject snapshots. Pick the permission when creating the token. Removing a vote still needs the web app.

- [#319](https://github.com/open-visual-regression/open-visual-regression/pull/319) [`ca1699e`](https://github.com/open-visual-regression/open-visual-regression/commit/ca1699e58533885c57e615cf0f7a3a47fb279596) Thanks [@tgfischer](https://github.com/tgfischer)! - Turn on Cache Components and Partial Prefetching. Each page now has a prerendered shell, so links load their page's skeleton ahead of the click and navigation shows it right away while the data streams in. Links to the same kind of page share one prefetch instead of one per link.

- [#529](https://github.com/open-visual-regression/open-visual-regression/pull/529) [`54bc735`](https://github.com/open-visual-regression/open-visual-regression/commit/54bc735e56c108919283cd3c90897c65010a64a0) Thanks [@tgfischer](https://github.com/tgfischer)! - The snapshots page shows each project's current baselines, instead of its latest main build with snapshots still in review or in flight. The status and baseline filters are gone from it.

### Patch Changes

- [#541](https://github.com/open-visual-regression/open-visual-regression/pull/541) [`e8e659f`](https://github.com/open-visual-regression/open-visual-regression/commit/e8e659f44e0605e321a0f5032edaf2dbc4a221b7) Thanks [@tgfischer](https://github.com/tgfischer)! - The web, worker, and bull-board Docker images run on Node.js 26 LTS instead of Node.js 24.

- [#542](https://github.com/open-visual-regression/open-visual-regression/pull/542) [`47d3c33`](https://github.com/open-visual-regression/open-visual-regression/commit/47d3c33a8d836b94c59ef51748a272a2c3e8bcc7) Thanks [@tgfischer](https://github.com/tgfischer)! - Pages send about half as many prefetch requests, now that the Next.js bug behind the endless prefetch loop is fixed.

- [#320](https://github.com/open-visual-regression/open-visual-regression/pull/320) [`80d8d3a`](https://github.com/open-visual-regression/open-visual-regression/commit/80d8d3a6fa977241a7126a9826e703f81943af65) Thanks [@tgfischer](https://github.com/tgfischer)! - Send `X-Accel-Buffering: no` so pages keep streaming behind nginx, and document turning off response buffering on other reverse proxies.

- [#547](https://github.com/open-visual-regression/open-visual-regression/pull/547) [`a99a093`](https://github.com/open-visual-regression/open-visual-regression/commit/a99a093499a9039bf3540208c0e0a89c4699f350) Thanks [@tgfischer](https://github.com/tgfischer)! - Keep the scroll position when going back to a list after approving or rejecting a build or snapshot, instead of jumping to the top once the page finishes reloading.

- [#314](https://github.com/open-visual-regression/open-visual-regression/pull/314) [`2113256`](https://github.com/open-visual-regression/open-visual-regression/commit/2113256e5de7c1799215c635cb031376438e47ba) Thanks [@tgfischer](https://github.com/tgfischer)! - Show loading skeletons on the new project, users, access tokens, and account pages.

- [#543](https://github.com/open-visual-regression/open-visual-regression/pull/543) [`7361191`](https://github.com/open-visual-regression/open-visual-regression/commit/73611910816d136cf6bde8e39be87d1c0ec26337) Thanks [@tgfischer](https://github.com/tgfischer)! - Opening `/settings` redirects straight to account settings before any page renders, so the redirect responds faster.

- [#525](https://github.com/open-visual-regression/open-visual-regression/pull/525) [`ad18be6`](https://github.com/open-visual-regression/open-visual-regression/commit/ad18be6aad848ac04b1eebad0fe92528c0ced105) Thanks [@tgfischer](https://github.com/tgfischer)! - The sidebar now lists recent builds first, with projects below them. It shows up to 50 recent builds and the 5 most recent projects, so the builds list scrolls without moving the projects section, even on large screens. The mobile navigation menu uses the same order and limits.

- [#315](https://github.com/open-visual-regression/open-visual-regression/pull/315) [`6a096ab`](https://github.com/open-visual-regression/open-visual-regression/commit/6a096abac9e2295b2a9a98eeff1398aaf8ba7d96) Thanks [@tgfischer](https://github.com/tgfischer)! - Show loading skeletons on the sign in, setup, and invitation pages.

- [#531](https://github.com/open-visual-regression/open-visual-regression/pull/531) [`1da0ff4`](https://github.com/open-visual-regression/open-visual-regression/commit/1da0ff40bd69bdcaa21b89c059c1df95c74c8751) Thanks [@tgfischer](https://github.com/tgfischer)! - Snapshot cards that name their project now show it alongside the browser and viewport, instead of on a row of its own.

- [#530](https://github.com/open-visual-regression/open-visual-regression/pull/530) [`263ac1a`](https://github.com/open-visual-regression/open-visual-regression/commit/263ac1a422f7bdece0aad863e8639397741a79ca) Thanks [@tgfischer](https://github.com/tgfischer)! - The snapshot page now remembers whether the right sidebar is open, which of its tabs is selected, and whether the diff overlay is shown, when you move between snapshots and after a reload.

- [#528](https://github.com/open-visual-regression/open-visual-regression/pull/528) [`4b4760a`](https://github.com/open-visual-regression/open-visual-regression/commit/4b4760aeed815484daae115685e30d7ed128f297) Thanks [@tgfischer](https://github.com/tgfischer)! - Filtering the snapshots page by `current` and a flag no longer hangs on large databases, since the query now starts from current baselines instead of every build's history.

- [#544](https://github.com/open-visual-regression/open-visual-regression/pull/544) [`feb3879`](https://github.com/open-visual-regression/open-visual-regression/commit/feb3879e3374a2e1979f551ef2d9531631e1f482) Thanks [@tgfischer](https://github.com/tgfischer)! - The settings sidebar stays filled in when you open settings, instead of going blank until your session loads.

- [#533](https://github.com/open-visual-regression/open-visual-regression/pull/533) [`34b4893`](https://github.com/open-visual-regression/open-visual-regression/commit/34b4893cacb2d2989ea5471117dafcfa62c2bf7a) Thanks [@tgfischer](https://github.com/tgfischer)! - Approving or rejecting a snapshot or a whole build now returns not found for builds in another organization, like the rest of the review actions.
- Updated dependencies [[`f2cdf08`](https://github.com/open-visual-regression/open-visual-regression/commit/f2cdf089f02bb377005b06d6780c0db7ec97e9ad), [`0d071e2`](https://github.com/open-visual-regression/open-visual-regression/commit/0d071e2c5e1b551d534b949562a6df00efaf0e84), [`4b4760a`](https://github.com/open-visual-regression/open-visual-regression/commit/4b4760aeed815484daae115685e30d7ed128f297), [`54bc735`](https://github.com/open-visual-regression/open-visual-regression/commit/54bc735e56c108919283cd3c90897c65010a64a0)]:
  - @ovr/api@0.5.8
  - @ovr/db@0.4.12
  - @ovr/builds@0.2.16
  - @ovr/reviews@0.1.31
  - @ovr/git-status@0.1.25
  - @ovr/queue@0.4.2
  - @ovr/ui@0.1.5

## 0.22.0

### Minor Changes

- [#522](https://github.com/open-visual-regression/open-visual-regression/pull/522) [`e5ff227`](https://github.com/open-visual-regression/open-visual-regression/commit/e5ff227e615f87d150bd5778e1fb8ea01011916b) Thanks [@tgfischer](https://github.com/tgfischer)! - **Breaking:** The Helm chart reads only its documented keys from the Secret, by name, instead of loading every key into the environment. If you use `existingSecret`:
  - Keys you added beyond the documented ones no longer reach OVR.
  - Pods won't start until the Secret has `DATABASE_URL`, `REDIS_URL`, `BETTER_AUTH_SECRET` and `OVR_GIT_TOKEN_ENCRYPTION_KEY`. Separate `DATABASE_*` variables aren't read.

- [#522](https://github.com/open-visual-regression/open-visual-regression/pull/522) [`e5ff227`](https://github.com/open-visual-regression/open-visual-regression/commit/e5ff227e615f87d150bd5778e1fb8ea01011916b) Thanks [@tgfischer](https://github.com/tgfischer)! - **Breaking:** The web app and worker read the GitHub App's private key from a mounted file named by `OVR_GITHUB_APP_PRIVATE_KEY_FILE`, so the key no longer sits in their environment. `OVR_GITHUB_APP_PRIVATE_KEY` is no longer read.
  - **Docker Compose:** mount the `.pem` file as a Compose secret and set `OVR_GITHUB_APP_ID` and `OVR_GITHUB_APP_PRIVATE_KEY_FILE` in `docker-compose.override.yml`. See the GitHub App docs page.
  - **Helm with `githubApp.privateKey`:** nothing to change, as long as the key is a multi-line string rather than one line with `\n` escapes.
  - **Helm with `existingSecret`:** rename the Secret's `OVR_GITHUB_APP_PRIVATE_KEY` entry to `github-app-private-key.pem` with real line breaks, drop `OVR_GITHUB_APP_ID`, and set `githubApp.appId`.

### Patch Changes

- [#523](https://github.com/open-visual-regression/open-visual-regression/pull/523) [`37fcada`](https://github.com/open-visual-regression/open-visual-regression/commit/37fcada89b2e33c088f9b133ad3f9e99e127f040) Thanks [@tgfischer](https://github.com/tgfischer)! - The build page's commit is now a pill matching the branch pills, without the external link icon, and sits with them ahead of the "view storybook" link. A branch build compared to main's latest baselines links its main pill to the main branch on the git provider.

- [#521](https://github.com/open-visual-regression/open-visual-regression/pull/521) [`42408bd`](https://github.com/open-visual-regression/open-visual-regression/commit/42408bd22478b33061a5bca2c5685dd87883becf) Thanks [@tgfischer](https://github.com/tgfischer)! - The snapshot header's metadata row no longer leaves a large gap between lines when its items wrap.

- Updated dependencies [[`e5ff227`](https://github.com/open-visual-regression/open-visual-regression/commit/e5ff227e615f87d150bd5778e1fb8ea01011916b)]:
  - @ovr/git-status@0.1.24

## 0.21.0

### Minor Changes

- [#518](https://github.com/open-visual-regression/open-visual-regression/pull/518) [`a5de392`](https://github.com/open-visual-regression/open-visual-regression/commit/a5de392712d79a710a8cb0620ee083e9fa4705f4) Thanks [@tgfischer](https://github.com/tgfischer)! - Skipped snapshots show the baseline they keep in snapshot grids instead of "no preview". Upgrading adds a column and index to snapshots; snapshots skipped earlier are unchanged.

### Patch Changes

- Updated dependencies [[`a5de392`](https://github.com/open-visual-regression/open-visual-regression/commit/a5de392712d79a710a8cb0620ee083e9fa4705f4)]:
  - @ovr/api@0.5.7
  - @ovr/db@0.4.11
  - @ovr/reviews@0.1.30
  - @ovr/ui@0.1.5
  - @ovr/builds@0.2.15
  - @ovr/git-status@0.1.23
  - @ovr/queue@0.4.1

## 0.20.0

### Minor Changes

- [#503](https://github.com/open-visual-regression/open-visual-regression/pull/503) [`262896c`](https://github.com/open-visual-regression/open-visual-regression/commit/262896c9d13281d663b35043d978cf28d3577d20) Thanks [@tgfischer](https://github.com/tgfischer)! - New metrics show how long builds of each size wait to start capturing, where capture time goes, and how busy capture workers are. See the metrics docs for the full list.

- [#501](https://github.com/open-visual-regression/open-visual-regression/pull/501) [`760dd6b`](https://github.com/open-visual-regression/open-visual-regression/commit/760dd6b606563e58e2ffd6653a771d7794f064c4) Thanks [@tgfischer](https://github.com/tgfischer)! - Large builds no longer wait behind newer, smaller builds for up to two hours: after 15 minutes in the queue, builds queued later can't pass them. Set `OVR_CAPTURE_QUEUE_MAX_DEADLINE_MINUTES` to change the limit.

- [#506](https://github.com/open-visual-regression/open-visual-regression/pull/506) [`b878f4b`](https://github.com/open-visual-regression/open-visual-regression/commit/b878f4b37b5b0d6b0a0a6f00aca707d18293ffb2) Thanks [@tgfischer](https://github.com/tgfischer)! - Capture stops waiting for a request after 5 seconds instead of 15. Set `OVR_CAPTURE_REQUEST_TIMEOUT_MS=15000` on the worker to keep the previous limit.

- [#512](https://github.com/open-visual-regression/open-visual-regression/pull/512) [`00c28b4`](https://github.com/open-visual-regression/open-visual-regression/commit/00c28b42590817756c2fd1ccc742a57abd62f22e) Thanks [@tgfischer](https://github.com/tgfischer)! - Projects can publish commit statuses as a GitHub App instead of with a personal token. When the deployment has an App configured, choose "github app" under the project's git integration settings.

- [#505](https://github.com/open-visual-regression/open-visual-regression/pull/505) [`cdc9485`](https://github.com/open-visual-regression/open-visual-regression/commit/cdc9485f1edadb4a2005e0c1c90b3b30248defb9) Thanks [@tgfischer](https://github.com/tgfischer)! - A snapshot's logs now list any request that never finished loading, so you can find the broken URLs its screenshot may be missing.

### Patch Changes

- [#515](https://github.com/open-visual-regression/open-visual-regression/pull/515) [`6c25c18`](https://github.com/open-visual-regression/open-visual-regression/commit/6c25c1803f4439590ebef714f125a4ad105d8ffa) Thanks [@tgfischer](https://github.com/tgfischer)! - The login, setup, forbidden and invitation pages no longer return a 404 when running the web app with `next dev`.

- [#510](https://github.com/open-visual-regression/open-visual-regression/pull/510) [`d1e0df9`](https://github.com/open-visual-regression/open-visual-regression/commit/d1e0df997134d11a400af9b19ef73e5dcfdb9946) Thanks [@tgfischer](https://github.com/tgfischer)! - Upgrading runs a migration that records how each project's git integration authenticates, ahead of GitHub App support. Existing token integrations keep working unchanged.

- [#513](https://github.com/open-visual-regression/open-visual-regression/pull/513) [`f56577c`](https://github.com/open-visual-regression/open-visual-regression/commit/f56577c872bffcc9188fbadd78b96d499de91636) Thanks [@tgfischer](https://github.com/tgfischer)! - The Helm chart accepts `githubApp.appId` and `githubApp.privateKey`, and the Compose files pass `OVR_GITHUB_APP_ID` and `OVR_GITHUB_APP_PRIVATE_KEY` through, for publishing commit statuses as a GitHub App.

- [#511](https://github.com/open-visual-regression/open-visual-regression/pull/511) [`0ef45ea`](https://github.com/open-visual-regression/open-visual-regression/commit/0ef45eac50a1f1b3fba2e280e835d5289d84ffb1) Thanks [@tgfischer](https://github.com/tgfischer)! - The web and worker read a GitHub App from `OVR_GITHUB_APP_ID` and `OVR_GITHUB_APP_PRIVATE_KEY`, and refuse to start if only one is set or the key isn't a valid RSA private key.

- [#514](https://github.com/open-visual-regression/open-visual-regression/pull/514) [`1f8c128`](https://github.com/open-visual-regression/open-visual-regression/commit/1f8c1280c44f15e695ecb82bb20eeb2a750eba83) Thanks [@tgfischer](https://github.com/tgfischer)! - The web app runs on Next.js 16.4.5, up from 16.4.3.

- [#504](https://github.com/open-visual-regression/open-visual-regression/pull/504) [`8bec07e`](https://github.com/open-visual-regression/open-visual-regression/commit/8bec07ed623a5324f219f867a469cdf4f8298668) Thanks [@tgfischer](https://github.com/tgfischer)! - Stories that show the same image from a host that never finishes responding no longer each wait out the full settle time. Once capture gives up on the image, later stories skip it.

- [#502](https://github.com/open-visual-regression/open-visual-regression/pull/502) [`35a89cd`](https://github.com/open-visual-regression/open-visual-regression/commit/35a89cdeba96008d143a4a745e614e25170fa017) Thanks [@tgfischer](https://github.com/tgfischer)! - The snapshots page loads quickly again on large databases, instead of scanning every snapshot. Upgrading adds two small indexes on in-flight snapshots and pending diffs.

- [#507](https://github.com/open-visual-regression/open-visual-regression/pull/507) [`1465129`](https://github.com/open-visual-regression/open-visual-regression/commit/1465129a39c90d5e67b40062546d52e2e44eda5a) Thanks [@tgfischer](https://github.com/tgfischer)! - The build page's "view storybook" link now sits right before the commit link in the build details row.

- Updated dependencies [[`262896c`](https://github.com/open-visual-regression/open-visual-regression/commit/262896c9d13281d663b35043d978cf28d3577d20), [`760dd6b`](https://github.com/open-visual-regression/open-visual-regression/commit/760dd6b606563e58e2ffd6653a771d7794f064c4), [`d1e0df9`](https://github.com/open-visual-regression/open-visual-regression/commit/d1e0df997134d11a400af9b19ef73e5dcfdb9946), [`00c28b4`](https://github.com/open-visual-regression/open-visual-regression/commit/00c28b42590817756c2fd1ccc742a57abd62f22e), [`0ef45ea`](https://github.com/open-visual-regression/open-visual-regression/commit/0ef45eac50a1f1b3fba2e280e835d5289d84ffb1), [`35a89cd`](https://github.com/open-visual-regression/open-visual-regression/commit/35a89cdeba96008d143a4a745e614e25170fa017)]:
  - @ovr/builds@0.2.14
  - @ovr/metrics@0.1.1
  - @ovr/db@0.4.10
  - @ovr/queue@0.4.0
  - @ovr/git-status@0.1.22
  - @ovr/api@0.5.6
  - @ovr/reviews@0.1.29
  - @ovr/storage@0.1.2
  - @ovr/ui@0.1.5

## 0.19.1

### Patch Changes

- [#497](https://github.com/open-visual-regression/open-visual-regression/pull/497) [`b2a96e1`](https://github.com/open-visual-regression/open-visual-regression/commit/b2a96e1fd7b8903d9a4bfa9fa60fbb788715c8cc) Thanks [@tgfischer](https://github.com/tgfischer)! - On small screens, the build page's "more actions" menu sits beside the build name, so builds with nothing to approve or reject no longer show a row holding just that button.

- [#498](https://github.com/open-visual-regression/open-visual-regression/pull/498) [`1ce7c07`](https://github.com/open-visual-regression/open-visual-regression/commit/1ce7c073cc1af4371be0cc4529f7a17a4ab29487) Thanks [@tgfischer](https://github.com/tgfischer)! - The snapshots page no longer repeats snapshots once per build. It shows each project's latest main build, or in-flight snapshots on any build when filtered to queued or processing.

- Updated dependencies [[`1ce7c07`](https://github.com/open-visual-regression/open-visual-regression/commit/1ce7c073cc1af4371be0cc4529f7a17a4ab29487)]:
  - @ovr/db@0.4.9
  - @ovr/api@0.5.5
  - @ovr/builds@0.2.13
  - @ovr/git-status@0.1.21
  - @ovr/queue@0.3.1
  - @ovr/reviews@0.1.28

## 0.19.0

### Minor Changes

- [#495](https://github.com/open-visual-regression/open-visual-regression/pull/495) [`88de1b2`](https://github.com/open-visual-regression/open-visual-regression/commit/88de1b27b19f6c33257aca1f54f47363beb91713) Thanks [@tgfischer](https://github.com/tgfischer)! - On small screens, the build page keeps approve and reject in view and moves viewing the Storybook, the latest build, rebuilding and canceling into a menu.

- [#484](https://github.com/open-visual-regression/open-visual-regression/pull/484) [`76aff77`](https://github.com/open-visual-regression/open-visual-regression/commit/76aff77e121d44d4f776a1147bac5563074dba78) Thanks [@tgfischer](https://github.com/tgfischer)! - Large builds no longer wait behind a steady stream of PR builds. The new default `deadline` capture queue policy still runs small builds first, but never past a large build's deadline. Set `OVR_CAPTURE_QUEUE_POLICY=round-robin` to keep the previous order.

- [#493](https://github.com/open-visual-regression/open-visual-regression/pull/493) [`dfd4571`](https://github.com/open-visual-regression/open-visual-regression/commit/dfd457143f8fddcfbdfc981d8c0e244fe7f3a358) Thanks [@tgfischer](https://github.com/tgfischer)! - Branch builds are compared against main at their merge base, so changes main made after the branch was cut no longer show up as the branch's own. This needs the full git history (`fetch-depth: 0`).

- [#479](https://github.com/open-visual-regression/open-visual-regression/pull/479) [`74b77e8`](https://github.com/open-visual-regression/open-visual-regression/commit/74b77e87cef549db2931d5eb2253a54c74d9e003) Thanks [@tgfischer](https://github.com/tgfischer)! - `snapshots.listStatuses`, `listBrowsers`, `listViewports` and `listFlags` return the options across every build when no `buildId` is given.

- [#478](https://github.com/open-visual-regression/open-visual-regression/pull/478) [`86af061`](https://github.com/open-visual-regression/open-visual-regression/commit/86af0617a3af2c134c8f3942800c139e12649455) Thanks [@tgfischer](https://github.com/tgfischer)! - `snapshots.list` lists every build's snapshots when no `buildId` is given, sorted by status or alphabetically, with each snapshot's build and project. Upgrading adds an index on snapshots without locking the table.

- [#481](https://github.com/open-visual-regression/open-visual-regression/pull/481) [`72a57f4`](https://github.com/open-visual-regression/open-visual-regression/commit/72a57f4c7ba6b5b647beda656df6bfb77645032f) Thanks [@tgfischer](https://github.com/tgfischer)! - Signing in now opens an overview page linking to projects, builds, and a new snapshots page, which lists every project's snapshots alphabetically with the build page's filters, plus project and current-baseline filters.

- [#480](https://github.com/open-visual-regression/open-visual-regression/pull/480) [`ae2504c`](https://github.com/open-visual-regression/open-visual-regression/commit/ae2504ccd335bdb4e213982749565e89baf4d2a9) Thanks [@tgfischer](https://github.com/tgfischer)! - `snapshots.list` filters by `projectIds`, and `baseline: true` keeps only snapshots that are their project's current baseline.

- [#487](https://github.com/open-visual-regression/open-visual-regression/pull/487) [`daa0808`](https://github.com/open-visual-regression/open-visual-regression/commit/daa0808519468aad95f2b312930b5eedab438471) Thanks [@tgfischer](https://github.com/tgfischer)! - The projects page and sidebar now list projects with the most builds first, then alphabetically by name, instead of the newest first.

- [#489](https://github.com/open-visual-regression/open-visual-regression/pull/489) [`4972a24`](https://github.com/open-visual-regression/open-visual-regression/commit/4972a24b5ad6dfd46eb2d1cf9f9464f61c1bbf5c) Thanks [@tgfischer](https://github.com/tgfischer)! - Metrics, alerts, and dashboard panels cover object storage: request failures and latency, deleted files, and files of purged builds or projects left in storage.

### Patch Changes

- [#490](https://github.com/open-visual-regression/open-visual-regression/pull/490) [`f487ace`](https://github.com/open-visual-regression/open-visual-regression/commit/f487acea37219c51971d0e7e1c49105010f8fbbf) Thanks [@tgfischer](https://github.com/tgfischer)! - Adds a table for the baselines main changes and a merge-base column on builds, in preparation for comparing branches against main as it was when they were cut. The upgrade builds the new index without blocking the running app.

- Updated dependencies [[`f487ace`](https://github.com/open-visual-regression/open-visual-regression/commit/f487acea37219c51971d0e7e1c49105010f8fbbf), [`88de1b2`](https://github.com/open-visual-regression/open-visual-regression/commit/88de1b27b19f6c33257aca1f54f47363beb91713), [`76aff77`](https://github.com/open-visual-regression/open-visual-regression/commit/76aff77e121d44d4f776a1147bac5563074dba78), [`dfd4571`](https://github.com/open-visual-regression/open-visual-regression/commit/dfd457143f8fddcfbdfc981d8c0e244fe7f3a358), [`74b77e8`](https://github.com/open-visual-regression/open-visual-regression/commit/74b77e87cef549db2931d5eb2253a54c74d9e003), [`86af061`](https://github.com/open-visual-regression/open-visual-regression/commit/86af0617a3af2c134c8f3942800c139e12649455), [`ae2504c`](https://github.com/open-visual-regression/open-visual-regression/commit/ae2504ccd335bdb4e213982749565e89baf4d2a9), [`479d610`](https://github.com/open-visual-regression/open-visual-regression/commit/479d61032e7f4c6a5c7cf446ef412f4caafe4daa), [`4972a24`](https://github.com/open-visual-regression/open-visual-regression/commit/4972a24b5ad6dfd46eb2d1cf9f9464f61c1bbf5c)]:
  - @ovr/db@0.4.8
  - @ovr/ui@0.1.5
  - @ovr/queue@0.3.0
  - @ovr/api@0.5.4
  - @ovr/builds@0.2.12
  - @ovr/reviews@0.1.27
  - @ovr/storage@0.1.1
  - @ovr/git-status@0.1.20

## 0.18.0

### Minor Changes

- [#476](https://github.com/open-visual-regression/open-visual-regression/pull/476) [`9caa71f`](https://github.com/open-visual-regression/open-visual-regression/commit/9caa71f69f9f64d008ae71f12ee80650c01cc7ce) Thanks [@tgfischer](https://github.com/tgfischer)! - Stories with a canvas, video, iframe, or shadow DOM are retaken until two screenshots match, so animating charts no longer flake. Set `screenshotStability` in `ovr.config.ts` or `parameters.ovr` to change it.

### Patch Changes

- [#473](https://github.com/open-visual-regression/open-visual-regression/pull/473) [`4e4e7a3`](https://github.com/open-visual-regression/open-visual-regression/commit/4e4e7a3928396d4d56b6e339dcacd1901f673a7b) Thanks [@tgfischer](https://github.com/tgfischer)! - Updates Next.js, Better Auth, and other dependencies to fix security advisories. A migration makes the `account.issuer` column, which Better Auth no longer uses, nullable.

- [#475](https://github.com/open-visual-regression/open-visual-regression/pull/475) [`f297ce1`](https://github.com/open-visual-regression/open-visual-regression/commit/f297ce19aad59bf2b9e90d89bdf844c0bc4be039) Thanks [@tgfischer](https://github.com/tgfischer)! - You can now rebuild a snapshot as soon as it has been captured and compared, even while the rest of its build is still running. Before, the rebuild button stayed hidden until the whole build finished.

- [#472](https://github.com/open-visual-regression/open-visual-regression/pull/472) [`7afb831`](https://github.com/open-visual-regression/open-visual-regression/commit/7afb831f475a3451d9c7744583d5aefc2392068f) Thanks [@tgfischer](https://github.com/tgfischer)! - The snapshot page now shows the baseline for skipped, errored, and canceled snapshots, not only for snapshots that were compared.

- [#469](https://github.com/open-visual-regression/open-visual-regression/pull/469) [`55a74a5`](https://github.com/open-visual-regression/open-visual-regression/commit/55a74a54a9bba9a5d6d8e13303f52f04a73882a4) Thanks [@tgfischer](https://github.com/tgfischer)! - The diff switch in the snapshot zoom modal now sits next to the baseline/new toggle.

- Updated dependencies [[`4e4e7a3`](https://github.com/open-visual-regression/open-visual-regression/commit/4e4e7a3928396d4d56b6e339dcacd1901f673a7b), [`f297ce1`](https://github.com/open-visual-regression/open-visual-regression/commit/f297ce19aad59bf2b9e90d89bdf844c0bc4be039), [`7afb831`](https://github.com/open-visual-regression/open-visual-regression/commit/7afb831f475a3451d9c7744583d5aefc2392068f), [`9caa71f`](https://github.com/open-visual-regression/open-visual-regression/commit/9caa71f69f9f64d008ae71f12ee80650c01cc7ce)]:
  - @ovr/db@0.4.7
  - @ovr/builds@0.2.11
  - @ovr/api@0.5.3
  - @ovr/queue@0.2.9
  - @ovr/ui@0.1.4
  - @ovr/git-status@0.1.19
  - @ovr/reviews@0.1.26

## 0.17.0

### Minor Changes

- [#454](https://github.com/open-visual-regression/open-visual-regression/pull/454) [`7a73f92`](https://github.com/open-visual-regression/open-visual-regression/commit/7a73f92fcdbd28af33cb9b8b0b96b3bc66f9be70) Thanks [@tgfischer](https://github.com/tgfischer)! - External hosts aren't blocked by default. Set `blockExternalRequests` in `ovr.config.ts` to block them, either all (`true`) or all but some (`{ allow: ["images.example.com"] }`), and override it for one story with `parameters.ovr.blockExternalRequests`. Stories that load images or fonts from another host may change once, since those now load.

### Patch Changes

- [#456](https://github.com/open-visual-regression/open-visual-regression/pull/456) [`3ecc66d`](https://github.com/open-visual-regression/open-visual-regression/commit/3ecc66d08cd328b884dfe15560d7ed8ef9f0c2da) Thanks [@tgfischer](https://github.com/tgfischer)! - Builds with many snapshots no longer wait behind a steady stream of smaller builds under the `round-robin` capture queue policy.

- Updated dependencies [[`7a73f92`](https://github.com/open-visual-regression/open-visual-regression/commit/7a73f92fcdbd28af33cb9b8b0b96b3bc66f9be70), [`3ecc66d`](https://github.com/open-visual-regression/open-visual-regression/commit/3ecc66d08cd328b884dfe15560d7ed8ef9f0c2da)]:
  - @ovr/api@0.5.2
  - @ovr/builds@0.2.10
  - @ovr/db@0.4.6
  - @ovr/queue@0.2.8
  - @ovr/ui@0.1.4
  - @ovr/reviews@0.1.25
  - @ovr/git-status@0.1.18

## 0.16.3

## 0.16.2

### Patch Changes

- Updated dependencies [[`1560be5`](https://github.com/open-visual-regression/open-visual-regression/commit/1560be58843ecd23b3c54c148451e8775cd6b26e)]:
  - @ovr/builds@0.2.9
  - @ovr/reviews@0.1.24

## 0.16.1

### Patch Changes

- Updated dependencies []:
  - @ovr/ui@0.1.4

## 0.16.0

### Minor Changes

- [#443](https://github.com/open-visual-regression/open-visual-regression/pull/443) [`9a652af`](https://github.com/open-visual-regression/open-visual-regression/commit/9a652af2fddab68a92a65dfb88359a9f1edfdc0b) Thanks [@tgfischer](https://github.com/tgfischer)! - Builds show how long they took to run, including time spent in the queue.

- [#445](https://github.com/open-visual-regression/open-visual-regression/pull/445) [`6b5a4d8`](https://github.com/open-visual-regression/open-visual-regression/commit/6b5a4d8f1e76ad4b351a99cfb0baaf604f00781a) Thanks [@tgfischer](https://github.com/tgfischer)! - Builds that have been superseded on their branch link to the latest build.

## 0.15.0

### Minor Changes

- [#441](https://github.com/open-visual-regression/open-visual-regression/pull/441) [`47af771`](https://github.com/open-visual-regression/open-visual-regression/commit/47af771b1e11fc4639f7947a3f1bb3b9d1b351f2) Thanks [@tgfischer](https://github.com/tgfischer)! - The web app and worker can serve metrics on builds, queues, snapshot captures, and worker health, so Prometheus, Grafana, Datadog, and other monitoring tools can track OVR without parsing its logs. Set `OVR_METRICS_PORT` (Helm: `metrics.enabled`) to turn them on. With the Prometheus Operator, the Helm chart can also create the scrape config, alerting rules, and a Grafana dashboard. See the Metrics page in the self-hosting docs.

### Patch Changes

- Updated dependencies [[`8bb7448`](https://github.com/open-visual-regression/open-visual-regression/commit/8bb74484257bc01831da1207be516dd01c3ad21c), [`79276f2`](https://github.com/open-visual-regression/open-visual-regression/commit/79276f236ad32d79fab0b5ad9494697490b2d562)]:
  - @ovr/queue@0.2.7
  - @ovr/builds@0.2.8
  - @ovr/db@0.4.5
  - @ovr/reviews@0.1.23
  - @ovr/git-status@0.1.17

## 0.14.5

### Patch Changes

- Updated dependencies []:
  - @ovr/ui@0.1.4

## 0.14.4

### Patch Changes

- [#429](https://github.com/open-visual-regression/open-visual-regression/pull/429) [`5c06f39`](https://github.com/open-visual-regression/open-visual-regression/commit/5c06f390a44b69f3aa0b8a7be22391528a45dfba) Thanks [@tgfischer](https://github.com/tgfischer)! - Docker images now run on Node.js 24.22.1, which includes the October 2026 Node.js security fixes.

- [#426](https://github.com/open-visual-regression/open-visual-regression/pull/426) [`c6930b4`](https://github.com/open-visual-regression/open-visual-regression/commit/c6930b404c01abf9b6a25cda64ce6a31c405edbd) Thanks [@tgfischer](https://github.com/tgfischer)! - Small builds no longer wait for every snapshot of a large build queued before them. Set `OVR_CAPTURE_QUEUE_POLICY=fifo` to keep the previous order.

- Updated dependencies [[`c6930b4`](https://github.com/open-visual-regression/open-visual-regression/commit/c6930b404c01abf9b6a25cda64ce6a31c405edbd)]:
  - @ovr/builds@0.2.7
  - @ovr/queue@0.2.6
  - @ovr/reviews@0.1.22

## 0.14.3

### Patch Changes

- [#423](https://github.com/open-visual-regression/open-visual-regression/pull/423) [`226ca93`](https://github.com/open-visual-regression/open-visual-regression/commit/226ca93ce845500ea939a199307dd28c2ceb5a99) Thanks [@tgfischer](https://github.com/tgfischer)! - Index the foreign keys that had no index on their referencing column, including `diffs.baseline_snapshot_id`. Without it, deleting a snapshot scanned every diff, which made the retention purge pin the database for hours. The upgrade builds the indexes without blocking the running app.

- Updated dependencies [[`26e384d`](https://github.com/open-visual-regression/open-visual-regression/commit/26e384dce69f59d73896bf27bb95860329bab761)]:
  - @ovr/builds@0.2.6
  - @ovr/db@0.4.4
  - @ovr/queue@0.2.5
  - @ovr/reviews@0.1.21
  - @ovr/git-status@0.1.16

## 0.14.2

### Patch Changes

- [#414](https://github.com/open-visual-regression/open-visual-regression/pull/414) [`7fe7872`](https://github.com/open-visual-regression/open-visual-regression/commit/7fe7872e285762435c62ffcc89856e0ff7c3af73) Thanks [@tgfischer](https://github.com/tgfischer)! - Long error messages on the snapshot page are now truncated to 4 lines, so they no longer push the snapshot far down the screen.

- [#415](https://github.com/open-visual-regression/open-visual-regression/pull/415) [`1784c87`](https://github.com/open-visual-regression/open-visual-regression/commit/1784c87b7a55ef8b685122595695f2584b4cf448) Thanks [@tgfischer](https://github.com/tgfischer)! - Pull request builds now show the same flaky snapshots as main-branch builds. `flags[].matchesEarlierVariant` is deprecated and always false.

- [#411](https://github.com/open-visual-regression/open-visual-regression/pull/411) [`8dfe727`](https://github.com/open-visual-regression/open-visual-regression/commit/8dfe727b5d3745703eaf38e5444ba084b40a68f1) Thanks [@tgfischer](https://github.com/tgfischer)! - Opening a snapshot from the snapshot history now shows the snapshot page skeleton instead of the build page skeleton.

- Updated dependencies [[`1784c87`](https://github.com/open-visual-regression/open-visual-regression/commit/1784c87b7a55ef8b685122595695f2584b4cf448), [`a269a15`](https://github.com/open-visual-regression/open-visual-regression/commit/a269a15f46915c5d027387a7f97583d8f0bc45ee)]:
  - @ovr/api@0.5.1
  - @ovr/db@0.4.3
  - @ovr/builds@0.2.5
  - @ovr/reviews@0.1.20
  - @ovr/git-status@0.1.15
  - @ovr/queue@0.2.4

## 0.14.1

### Patch Changes

- [#408](https://github.com/open-visual-regression/open-visual-regression/pull/408) [`773d6ac`](https://github.com/open-visual-regression/open-visual-regression/commit/773d6ac0ba4c391cfac5f2ee7e8684f3bc03d7a0) Thanks [@tgfischer](https://github.com/tgfischer)! - The snapshot History tab loads in one request and opens with the snapshot you're viewing centered, instead of flashing an empty message or shifting the list as newer builds arrive. History starts loading when you open the sidebar or hover the tab. `snapshots.getHistory` takes `align: "center"` to return the builds on both sides of the snapshot in its first page.

## 0.14.0

### Minor Changes

- [#401](https://github.com/open-visual-regression/open-visual-regression/pull/401) [`fd89747`](https://github.com/open-visual-regression/open-visual-regression/commit/fd897479d913a273fad01c5a8d8144288fb8c86a) Thanks [@tgfischer](https://github.com/tgfischer)! - Filter builds by commit on the builds page and the project page.

- [#403](https://github.com/open-visual-regression/open-visual-regression/pull/403) [`174cc13`](https://github.com/open-visual-regression/open-visual-regression/commit/174cc13e5d17b30efe95bc856a02ccb24519d070) Thanks [@tgfischer](https://github.com/tgfischer)! - `snapshots.getHistory` starts at the given snapshot, pages to older and newer builds with `nextCursor` and `previousCursor`, and includes each snapshot's image path and flags.

- [#405](https://github.com/open-visual-regression/open-visual-regression/pull/405) [`565920a`](https://github.com/open-visual-regression/open-visual-regression/commit/565920a6b7e0c9136d9a2cd9f3a450497d1bb63c) Thanks [@tgfischer](https://github.com/tgfischer)! - Add a History tab to the snapshot sidebar that shows the snapshot's screenshot in each main branch build, with its status and warnings. It opens at the snapshot you're viewing and loads more builds as you scroll. Click a screenshot to open that snapshot.

### Patch Changes

- [#402](https://github.com/open-visual-regression/open-visual-regression/pull/402) [`ba549ab`](https://github.com/open-visual-regression/open-visual-regression/commit/ba549abb4c13b42e7ef50ce9cb975e0ce89b1ac4) Thanks [@tgfischer](https://github.com/tgfischer)! - Speed up loading a snapshot's history, which scanned every snapshot on each page. The upgrade builds the new index without blocking the running app, and two migrators starting at once no longer deadlock on it.

- [#398](https://github.com/open-visual-regression/open-visual-regression/pull/398) [`d7d110a`](https://github.com/open-visual-regression/open-visual-regression/commit/d7d110a36ab0310cd663ac9be8432c658c2675c3) Thanks [@tgfischer](https://github.com/tgfischer)! - The reviews and activity panel on the snapshot page no longer shows a left border on mobile, where it takes up the full width.

- [#399](https://github.com/open-visual-regression/open-visual-regression/pull/399) [`c946060`](https://github.com/open-visual-regression/open-visual-regression/commit/c9460607190f859a7552ebb1f43cbb00d06b1b79) Thanks [@tgfischer](https://github.com/tgfischer)! - Keep the snapshot zoom toolbar on one line on mobile by hiding the 100% and fit buttons there, and drop the baseline commit from the zoom dialog since it already shows above the snapshot.

- Updated dependencies []:
  - @ovr/ui@0.1.4

## 0.13.0

### Minor Changes

- [#394](https://github.com/open-visual-regression/open-visual-regression/pull/394) [`2dfc905`](https://github.com/open-visual-regression/open-visual-regression/commit/2dfc905486a46e9ca878f1ddfa56b76b0c584e05) Thanks [@tgfischer](https://github.com/tgfischer)! - Click a snapshot to zoom in on it, and switch between the baseline and new snapshot in the zoom dialog to compare them. The new snapshot opens with the diff shown or hidden to match the split view.

### Patch Changes

- [#393](https://github.com/open-visual-regression/open-visual-regression/pull/393) [`bbef1f4`](https://github.com/open-visual-regression/open-visual-regression/commit/bbef1f4f2928cf45c079b139570f4fe9801e3ea5) Thanks [@tgfischer](https://github.com/tgfischer)! - The baseline and new snapshot now line up at the same scale in the slider and split views when they have different sizes.

- [#396](https://github.com/open-visual-regression/open-visual-regression/pull/396) [`1555f79`](https://github.com/open-visual-regression/open-visual-regression/commit/1555f7939d6a8e136b06ae88c31f1565b5d843d9) Thanks [@tgfischer](https://github.com/tgfischer)! - Opening a build from the sidebar now shows the build page skeleton instead of the project builds list skeleton.

## 0.12.0

### Minor Changes

- [#389](https://github.com/open-visual-regression/open-visual-regression/pull/389) [`8e45f3a`](https://github.com/open-visual-regression/open-visual-regression/commit/8e45f3a709ea77e73beaad2fc96a1b1dcf407960) Thanks [@tgfischer](https://github.com/tgfischer)! - Add `processingMs` to the snapshots in `snapshots.list`, and show it on snapshot cards in a build, next to the browser and viewport.

- [#387](https://github.com/open-visual-regression/open-visual-regression/pull/387) [`cc7d7e1`](https://github.com/open-visual-regression/open-visual-regression/commit/cc7d7e149a4fffec1c5852febce0111b6225d7cc) Thanks [@tgfischer](https://github.com/tgfischer)! - The snapshot page shows how long a snapshot took to process, next to its browser and viewport. The time appears once processing has finished. Snapshots captured before this release show no time.

- [#383](https://github.com/open-visual-regression/open-visual-regression/pull/383) [`cb2a6e7`](https://github.com/open-visual-regression/open-visual-regression/commit/cb2a6e71cf356993afc3ff576632a66282916d22) Thanks [@tgfischer](https://github.com/tgfischer)! - OVR can sign people in from the identity an SSO proxy forwards, so deployments behind Okta or another identity provider no longer ask for a second password. Set `OVR_AUTH_MODE=trusted-proxy` (Helm: `auth.mode`) to turn it on. Existing users keep their accounts, matched by email. Roles come from the identity provider's groups and update on every request. See the SSO page in the self-hosting docs.

### Patch Changes

- [#391](https://github.com/open-visual-regression/open-visual-regression/pull/391) [`9abd039`](https://github.com/open-visual-regression/open-visual-regression/commit/9abd0397d51a44ee26bd98bccca762a3f47b874e) Thanks [@tgfischer](https://github.com/tgfischer)! - Approving or rejecting a snapshot now moves on to the next one immediately instead of waiting for the vote to save.

- Updated dependencies [[`8e45f3a`](https://github.com/open-visual-regression/open-visual-regression/commit/8e45f3a709ea77e73beaad2fc96a1b1dcf407960)]:
  - @ovr/api@0.5.0
  - @ovr/builds@0.2.4
  - @ovr/reviews@0.1.19

## 0.11.2

### Patch Changes

- Updated dependencies [[`6f32f54`](https://github.com/open-visual-regression/open-visual-regression/commit/6f32f54c5d60542e3c25fbdc6f6feb98a26373d9), [`ecf4162`](https://github.com/open-visual-regression/open-visual-regression/commit/ecf41625621ccb55b5953932a21058264af44c08)]:
  - @ovr/db@0.4.2
  - @ovr/builds@0.2.3
  - @ovr/git-status@0.1.14
  - @ovr/queue@0.2.3
  - @ovr/reviews@0.1.18

## 0.11.1

### Patch Changes

- Updated dependencies [[`0d851dc`](https://github.com/open-visual-regression/open-visual-regression/commit/0d851dc7ef40b62a768fde90552fc8bfec95b58f), [`f9be809`](https://github.com/open-visual-regression/open-visual-regression/commit/f9be809548dc835fcaf9b9b1ac9c8964fe1c50cd)]:
  - @ovr/db@0.4.1
  - @ovr/builds@0.2.2
  - @ovr/git-status@0.1.13
  - @ovr/queue@0.2.2
  - @ovr/reviews@0.1.17

## 0.11.0

### Minor Changes

- [#338](https://github.com/open-visual-regression/open-visual-regression/pull/338) [`8f8c3fb`](https://github.com/open-visual-regression/open-visual-regression/commit/8f8c3fb945d6f91412f59d578b9bddf50a894048) Thanks [@tgfischer](https://github.com/tgfischer)! - API responses include the server's version in the `x-ovr-version` header, and the CLI says when a command needs a newer server.

- [#336](https://github.com/open-visual-regression/open-visual-regression/pull/336) [`23dce06`](https://github.com/open-visual-regression/open-visual-regression/commit/23dce063717c0cbb8b78a6b8ee7048287057848c) Thanks [@tgfischer](https://github.com/tgfischer)! - Add `flags` to snapshot responses: flag names in `snapshots.list`, and each flag with its details in `snapshots.getOne`. `isFlaky` and `hasUncaughtPageError` are deprecated.

- [#339](https://github.com/open-visual-regression/open-visual-regression/pull/339) [`dd78378`](https://github.com/open-visual-regression/open-visual-regression/commit/dd78378a08d5225a897ba1c8124bc0f8252f913b) Thanks [@tgfischer](https://github.com/tgfischer)! - Add `ovr snapshots history` to show a snapshot's screenshot across recent builds.

### Patch Changes

- [#333](https://github.com/open-visual-regression/open-visual-regression/pull/333) [`3c29cec`](https://github.com/open-visual-regression/open-visual-regression/commit/3c29cec506066fe5a7187a9dc2317679b813eb10) Thanks [@tgfischer](https://github.com/tgfischer)! - Show when flaky detection is next scheduled to run on the jobs settings page.

- [#312](https://github.com/open-visual-regression/open-visual-regression/pull/312) [`1693f5d`](https://github.com/open-visual-regression/open-visual-regression/commit/1693f5dd5ee5bb38488cfcbd7df79892bf31d64a) Thanks [@tgfischer](https://github.com/tgfischer)! - Fix pages endlessly prefetching links in the background while they are open.

- [#313](https://github.com/open-visual-regression/open-visual-regression/pull/313) [`98552ff`](https://github.com/open-visual-regression/open-visual-regression/commit/98552ff84d5c2cd19e77584c352996af7e14567d) Thanks [@tgfischer](https://github.com/tgfischer)! - Show a project's updated name and details in the navigation right after saving its settings.

- Updated dependencies [[`8f8c3fb`](https://github.com/open-visual-regression/open-visual-regression/commit/8f8c3fb945d6f91412f59d578b9bddf50a894048), [`23dce06`](https://github.com/open-visual-regression/open-visual-regression/commit/23dce063717c0cbb8b78a6b8ee7048287057848c), [`dd78378`](https://github.com/open-visual-regression/open-visual-regression/commit/dd78378a08d5225a897ba1c8124bc0f8252f913b)]:
  - @ovr/api@0.4.0
  - @ovr/db@0.4.0
  - @ovr/ui@0.1.4
  - @ovr/builds@0.2.1
  - @ovr/reviews@0.1.16
  - @ovr/git-status@0.1.12
  - @ovr/queue@0.2.1

## 0.10.0

### Minor Changes

- [#307](https://github.com/open-visual-regression/open-visual-regression/pull/307) [`1a46b57`](https://github.com/open-visual-regression/open-visual-regression/commit/1a46b5760e151026056a0f7b5162b8991e97806c) Thanks [@tgfischer](https://github.com/tgfischer)! - Show when flaky detection last ran and add a "run now" button to the jobs page. Running saves any unsaved changes first, so it runs with the settings on screen. The button is disabled with a spinner while a run is in progress, and the page refreshes until the run finishes. Starting a run is refused when flaky detection is disabled or already running.

### Patch Changes

- Updated dependencies [[`1a46b57`](https://github.com/open-visual-regression/open-visual-regression/commit/1a46b5760e151026056a0f7b5162b8991e97806c)]:
  - @ovr/api@0.3.0
  - @ovr/builds@0.2.0
  - @ovr/db@0.3.0
  - @ovr/queue@0.2.0
  - @ovr/ui@0.1.4
  - @ovr/reviews@0.1.15
  - @ovr/git-status@0.1.11

## 0.9.4

### Patch Changes

- [#303](https://github.com/open-visual-regression/open-visual-regression/pull/303) [`f059de4`](https://github.com/open-visual-regression/open-visual-regression/commit/f059de4dd22306ed975024b2680bd1d25d6fcfaa) Thanks [@tgfischer](https://github.com/tgfischer)! - Let admins read and update flaky detection settings through the API. Saving reschedules the flaky snapshot dispatch, so a new schedule applies without restarting the worker.

- [#304](https://github.com/open-visual-regression/open-visual-regression/pull/304) [`8eb78b5`](https://github.com/open-visual-regression/open-visual-regression/commit/8eb78b5d41a752f9e544adf3c2d975ec518de2fa) Thanks [@tgfischer](https://github.com/tgfischer)! - Add a jobs page to the admin settings where flaky detection can be turned on, scheduled and tuned.

- [#295](https://github.com/open-visual-regression/open-visual-regression/pull/295) [`756a5b3`](https://github.com/open-visual-regression/open-visual-regression/commit/756a5b38e9fee5c07525daf34227cca2c934842f) Thanks [@tgfischer](https://github.com/tgfischer)! - Accept a `flags` filter on `snapshots.list` and `snapshots.getAdjacent`, and list the flags present in a build with `snapshots.listFlags`.

- [#296](https://github.com/open-visual-regression/open-visual-regression/pull/296) [`a24ad49`](https://github.com/open-visual-regression/open-visual-regression/commit/a24ad4986e4c12df320bb6e4df3d448e62318e25) Thanks [@tgfischer](https://github.com/tgfischer)! - Filter a build's snapshots to flaky ones or ones with warnings from a new flags filter.

- Updated dependencies [[`f059de4`](https://github.com/open-visual-regression/open-visual-regression/commit/f059de4dd22306ed975024b2680bd1d25d6fcfaa), [`c1f0578`](https://github.com/open-visual-regression/open-visual-regression/commit/c1f0578966bd70195900367943cc9db9511b2789), [`990c406`](https://github.com/open-visual-regression/open-visual-regression/commit/990c406d9b44c6c258fcc84b05d97497381306fe), [`8eb78b5`](https://github.com/open-visual-regression/open-visual-regression/commit/8eb78b5d41a752f9e544adf3c2d975ec518de2fa), [`839acca`](https://github.com/open-visual-regression/open-visual-regression/commit/839accaa17ba3e735f64cc62fdad9665a1e5d48c), [`756a5b3`](https://github.com/open-visual-regression/open-visual-regression/commit/756a5b38e9fee5c07525daf34227cca2c934842f), [`43e1f76`](https://github.com/open-visual-regression/open-visual-regression/commit/43e1f763904fd2d3b7f807205faad089a8db9db9)]:
  - @ovr/api@0.2.6
  - @ovr/builds@0.1.14
  - @ovr/queue@0.1.11
  - @ovr/db@0.2.8
  - @ovr/ui@0.1.3
  - @ovr/reviews@0.1.14
  - @ovr/git-status@0.1.10

## 0.9.3

### Patch Changes

- [#290](https://github.com/open-visual-regression/open-visual-regression/pull/290) [`925dfb7`](https://github.com/open-visual-regression/open-visual-regression/commit/925dfb762442ab2fc021edf33bfdd087a2246785) Thanks [@tgfischer](https://github.com/tgfischer)! - Mark a feature-branch snapshot as flaky when its change matches a look the story already had on main.

- [#289](https://github.com/open-visual-regression/open-visual-regression/pull/289) [`1550283`](https://github.com/open-visual-regression/open-visual-regression/commit/1550283a9514748c485b49f8084004d1d598b9d6) Thanks [@tgfischer](https://github.com/tgfischer)! - Show a flaky badge on snapshots of flaky stories.

- [#288](https://github.com/open-visual-regression/open-visual-regression/pull/288) [`1651aaf`](https://github.com/open-visual-regression/open-visual-regression/commit/1651aaf99b25db20472c486080bbc87b0b13588e) Thanks [@tgfischer](https://github.com/tgfischer)! - Report whether each snapshot is flaky.

- Updated dependencies [[`925dfb7`](https://github.com/open-visual-regression/open-visual-regression/commit/925dfb762442ab2fc021edf33bfdd087a2246785), [`1550283`](https://github.com/open-visual-regression/open-visual-regression/commit/1550283a9514748c485b49f8084004d1d598b9d6), [`2188523`](https://github.com/open-visual-regression/open-visual-regression/commit/21885235b03d37d3bb2c8cca94cecf7d570cbd91), [`1651aaf`](https://github.com/open-visual-regression/open-visual-regression/commit/1651aaf99b25db20472c486080bbc87b0b13588e), [`f5744e5`](https://github.com/open-visual-regression/open-visual-regression/commit/f5744e59bd6663553adf517b4efc5ee985ad32bb), [`85ebeca`](https://github.com/open-visual-regression/open-visual-regression/commit/85ebeca9697afe1ce475cb4b25d8012efa70409c), [`4c3d8c6`](https://github.com/open-visual-regression/open-visual-regression/commit/4c3d8c6b7143869b1f8d7ece13feaa1acae558ad), [`65c8f48`](https://github.com/open-visual-regression/open-visual-regression/commit/65c8f4824fe4cf4642fd3ad8b261d30ded2a6a68)]:
  - @ovr/db@0.2.7
  - @ovr/ui@0.1.2
  - @ovr/queue@0.1.10
  - @ovr/builds@0.1.13
  - @ovr/api@0.2.5
  - @ovr/git-status@0.1.9
  - @ovr/reviews@0.1.13

## 0.9.2

### Patch Changes

- [#281](https://github.com/open-visual-regression/open-visual-regression/pull/281) [`e78e057`](https://github.com/open-visual-regression/open-visual-regression/commit/e78e057c045bdbbff81939d6508a558823579c9a) Thanks [@tgfischer](https://github.com/tgfischer)! - Enforce review rules on the server instead of only hiding buttons. Voting on a snapshot is refused once a newer build has landed on the branch or the snapshot failed, and approving or rejecting a whole build is also refused while it is running, canceled, or errored. Build and snapshot details now expose `isReviewable` so the UI shows the review buttons only when a vote would be accepted.

- Updated dependencies [[`e78e057`](https://github.com/open-visual-regression/open-visual-regression/commit/e78e057c045bdbbff81939d6508a558823579c9a)]:
  - @ovr/api@0.2.4
  - @ovr/builds@0.1.12
  - @ovr/reviews@0.1.12

## 0.9.1

### Patch Changes

- [#278](https://github.com/open-visual-regression/open-visual-regression/pull/278) [`d920581`](https://github.com/open-visual-regression/open-visual-regression/commit/d920581f468ad7a21f7a8596bc964625096528e0) Thanks [@tgfischer](https://github.com/tgfischer)! - The login page no longer queries the database on every visit once setup is complete, and signed-in sessions are re-checked against the database every 5 minutes instead of every minute. Idle deployments on scale-to-zero databases stay asleep longer.

## 0.9.0

### Minor Changes

- [#276](https://github.com/open-visual-regression/open-visual-regression/pull/276) [`5cd6588`](https://github.com/open-visual-regression/open-visual-regression/commit/5cd658814ea10a6d55fdfa273458b306858d9964) Thanks [@tgfischer](https://github.com/tgfischer)! - Add a zoom button to each snapshot on the snapshot page. It opens the image full screen, where you can zoom, pan and reset to fit or 100%. The diff overlay stays in place and can be toggled without losing your position. The diff toggle now sits in the new snapshot's header.

## 0.8.0

### Minor Changes

- [#268](https://github.com/open-visual-regression/open-visual-regression/pull/268) [`8f7e318`](https://github.com/open-visual-regression/open-visual-regression/commit/8f7e318ce56656f36cc206fa58341652c7662080) Thanks [@tgfischer](https://github.com/tgfischer)! - Add a "disable" button to a project's git integration that stops it from updating CI checks, with a matching "enable" button to turn it back on. Commit and branch links keep working while it's disabled.

### Patch Changes

- [#270](https://github.com/open-visual-regression/open-visual-regression/pull/270) [`8d521a4`](https://github.com/open-visual-regression/open-visual-regression/commit/8d521a4e94f47700f8ed5123accfabd248392c8c) Thanks [@tgfischer](https://github.com/tgfischer)! - Retrying `ovr upload` after a network error no longer creates a duplicate build that cancels the first one.

- [#269](https://github.com/open-visual-regression/open-visual-regression/pull/269) [`c4b462c`](https://github.com/open-visual-regression/open-visual-regression/commit/c4b462c7faeae38b34d440c17d15afcc7fe39ebb) Thanks [@tgfischer](https://github.com/tgfischer)! - When the build queue can't be reached, uploads now fail within seconds and the build is marked as failed with the reason, instead of hanging and staying queued.

- [#274](https://github.com/open-visual-regression/open-visual-regression/pull/274) [`7d343ab`](https://github.com/open-visual-regression/open-visual-regression/commit/7d343ab479b8c49c71237d1edaa70b88862b49ba) Thanks [@tgfischer](https://github.com/tgfischer)! - Finished queue jobs are now removed from Redis after an hour (failed ones after a week), instead of being kept forever and eventually exhausting Redis memory.

- Updated dependencies []:
  - @ovr/ui@0.1.1

## 0.7.0

### Minor Changes

- [#266](https://github.com/open-visual-regression/open-visual-regression/pull/266) [`562186d`](https://github.com/open-visual-regression/open-visual-regression/commit/562186d5828bac42e2f0068b4f3750beb016f0a5) Thanks [@tgfischer](https://github.com/tgfischer)! - Add a `waitForTimeout` option to wait a fixed number of milliseconds before a story's screenshot is taken, for stories whose data or images take a while to load. Set it for every story in `ovr.config.ts`, or for one story with `parameters.ovr.waitForTimeout`. Defaults to `0`, at most `30000`.

### Patch Changes

- Updated dependencies []:
  - @ovr/ui@0.1.1

## 0.6.4

### Patch Changes

- Updated dependencies [[`01010bd`](https://github.com/open-visual-regression/open-visual-regression/commit/01010bdea54b07eda9bb4b2b131abd1055ee82a1), [`4ecd06f`](https://github.com/open-visual-regression/open-visual-regression/commit/4ecd06f3927efe6b17865e6d877e7f5692164238)]:
  - @ovr/builds@0.1.11
  - @ovr/queue@0.1.9
  - @ovr/db@0.2.6
  - @ovr/reviews@0.1.11
  - @ovr/git-status@0.1.8

## 0.6.3

### Patch Changes

- [#249](https://github.com/open-visual-regression/open-visual-regression/pull/249) [`73f7fda`](https://github.com/open-visual-regression/open-visual-regression/commit/73f7fda61041627356c9ad7a183efb4007f47ac0) Thanks [@tgfischer](https://github.com/tgfischer)! - Add an endpoint that returns a project's baseline build: the latest successful build on its main branch.

- [#248](https://github.com/open-visual-regression/open-visual-regression/pull/248) [`020759a`](https://github.com/open-visual-regression/open-visual-regression/commit/020759aceccb7baaa47641a9527b5a73b0af3275) Thanks [@tgfischer](https://github.com/tgfischer)! - Show the test connection and disconnect actions right after saving a git integration, and hide them after disconnecting, without reloading the page.

- [#253](https://github.com/open-visual-regression/open-visual-regression/pull/253) [`6f929cc`](https://github.com/open-visual-regression/open-visual-regression/commit/6f929cc8f4803bcafc678d21da5c63fad0e40b29) Thanks [@tgfischer](https://github.com/tgfischer)! - Return to the page you opened after signing in.

- [#257](https://github.com/open-visual-regression/open-visual-regression/pull/257) [`4177ca9`](https://github.com/open-visual-regression/open-visual-regression/commit/4177ca9e0503839b9c40b34041ef9e981076edf4) Thanks [@tgfischer](https://github.com/tgfischer)! - Show a warning badge on snapshot cards when the story rendered with an uncaught error.

- [#252](https://github.com/open-visual-regression/open-visual-regression/pull/252) [`9e51c55`](https://github.com/open-visual-regression/open-visual-regression/commit/9e51c5526547457dd7519d79d7854fa99ee773ed) Thanks [@tgfischer](https://github.com/tgfischer)! - Add stable links to a project's baseline build and baseline Storybook.

- [#251](https://github.com/open-visual-regression/open-visual-regression/pull/251) [`12bbb1e`](https://github.com/open-visual-regression/open-visual-regression/commit/12bbb1ee61ebf33b75e1a0741b871ae144376eaf) Thanks [@tgfischer](https://github.com/tgfischer)! - Add a "view baseline" button to the project builds page.

- Updated dependencies [[`73f7fda`](https://github.com/open-visual-regression/open-visual-regression/commit/73f7fda61041627356c9ad7a183efb4007f47ac0), [`4177ca9`](https://github.com/open-visual-regression/open-visual-regression/commit/4177ca9e0503839b9c40b34041ef9e981076edf4), [`9e51c55`](https://github.com/open-visual-regression/open-visual-regression/commit/9e51c5526547457dd7519d79d7854fa99ee773ed), [`12bbb1e`](https://github.com/open-visual-regression/open-visual-regression/commit/12bbb1ee61ebf33b75e1a0741b871ae144376eaf)]:
  - @ovr/api@0.2.3
  - @ovr/builds@0.1.10
  - @ovr/db@0.2.5
  - @ovr/ui@0.1.1
  - @ovr/reviews@0.1.10
  - @ovr/git-status@0.1.7
  - @ovr/queue@0.1.8

## 0.6.2

### Patch Changes

- [#246](https://github.com/open-visual-regression/open-visual-regression/pull/246) [`e2ae5d8`](https://github.com/open-visual-regression/open-visual-regression/commit/e2ae5d884253dffbd996b4bbd946b6b9d4778cc6) Thanks [@tgfischer](https://github.com/tgfischer)! - Restore the close button on the mobile navigation sheet, on its own row above the sidebar links so it no longer overlaps the projects heading link.

- [#242](https://github.com/open-visual-regression/open-visual-regression/pull/242) [`aff53e1`](https://github.com/open-visual-regression/open-visual-regression/commit/aff53e1caa0235dd8c7283d0f8c6eef7cc2352a3) Thanks [@tgfischer](https://github.com/tgfischer)! - Add `upload storybook --only-affected` to capture only the stories a change can affect.

- [#241](https://github.com/open-visual-regression/open-visual-regression/pull/241) [`16d2294`](https://github.com/open-visual-regression/open-visual-regression/commit/16d22944b317faf70e5b54f256231c4f73816aee) Thanks [@tgfischer](https://github.com/tgfischer)! - Let an upload skip targets its changes can't affect. Skipped targets keep their baselines.

- Updated dependencies [[`aff53e1`](https://github.com/open-visual-regression/open-visual-regression/commit/aff53e1caa0235dd8c7283d0f8c6eef7cc2352a3), [`16d2294`](https://github.com/open-visual-regression/open-visual-regression/commit/16d22944b317faf70e5b54f256231c4f73816aee)]:
  - @ovr/api@0.2.2
  - @ovr/builds@0.1.9
  - @ovr/db@0.2.4
  - @ovr/queue@0.1.7
  - @ovr/ui@0.1.0
  - @ovr/reviews@0.1.9
  - @ovr/git-status@0.1.6

## 0.6.1

### Patch Changes

- Updated dependencies [[`9edbf39`](https://github.com/open-visual-regression/open-visual-regression/commit/9edbf39d9dc6b56d1529668611c54d557067bbe8)]:
  - @ovr/db@0.2.3
  - @ovr/builds@0.1.8
  - @ovr/git-status@0.1.5
  - @ovr/queue@0.1.6
  - @ovr/reviews@0.1.8

## 0.6.0

### Patch Changes

- [#233](https://github.com/open-visual-regression/open-visual-regression/pull/233) [`7237920`](https://github.com/open-visual-regression/open-visual-regression/commit/72379203107e43351fbcc25628fccd0d1295bde7) Thanks [@tgfischer](https://github.com/tgfischer)! - Support Redis Cluster. Set `REDIS_MODE=cluster`, or `redis.mode: cluster` in the Helm chart.

- Updated dependencies [[`7237920`](https://github.com/open-visual-regression/open-visual-regression/commit/72379203107e43351fbcc25628fccd0d1295bde7)]:
  - @ovr/queue@0.1.5
  - @ovr/builds@0.1.7
  - @ovr/reviews@0.1.7

## 0.5.4

### Patch Changes

- [#230](https://github.com/open-visual-regression/open-visual-regression/pull/230) [`aa1d4ee`](https://github.com/open-visual-regression/open-visual-regression/commit/aa1d4eeeba1989b5cd4470dd8a4c80a98bbc056b) Thanks [@tgfischer](https://github.com/tgfischer)! - The sidebar no longer shows the builds page's loading skeleton, stays in place when moving between projects and builds, and no longer holds up navigation while it loads.

## 0.5.3

### Patch Changes

- [#228](https://github.com/open-visual-regression/open-visual-regression/pull/228) [`0c2eb33`](https://github.com/open-visual-regression/open-visual-regression/commit/0c2eb33694fd316b8004d6a4ca7706379d2ebc0e) Thanks [@tgfischer](https://github.com/tgfischer)! - Fix the sidebar sometimes showing the main content's loading skeleton instead of its own.

## 0.5.2

### Patch Changes

- [#225](https://github.com/open-visual-regression/open-visual-regression/pull/225) [`36a6db1`](https://github.com/open-visual-regression/open-visual-regression/commit/36a6db1153c53e1abb0b929fcf2ca71706c6da74) Thanks [@tgfischer](https://github.com/tgfischer)! - Add a rebuild button to the snapshot page.

  A reviewer can re-capture a single snapshot without rebuilding the whole
  build. The confirmation spells out that the screenshot, logs, diff and any
  review on it are replaced, and the button also shows for an errored
  snapshot, which has nothing to review.

- [#224](https://github.com/open-visual-regression/open-visual-regression/pull/224) [`c07442d`](https://github.com/open-visual-regression/open-visual-regression/commit/c07442d355afa70ef5a81e9b35936ac5b9e3347f) Thanks [@tgfischer](https://github.com/tgfischer)! - Expose `snapshots.rebuild`, which re-captures the given snapshots of a build.

  Reviewers and admins can rebuild up to 100 snapshots of a build at a time.
  `snapshots.getOne` now reports `isRebuildable` so a caller can tell whether a
  snapshot can be rebuilt before asking.

- Updated dependencies [[`2273afc`](https://github.com/open-visual-regression/open-visual-regression/commit/2273afc3e92f607a538bb5ca7c7f931495b476d1), [`c07442d`](https://github.com/open-visual-regression/open-visual-regression/commit/c07442d355afa70ef5a81e9b35936ac5b9e3347f), [`9ba80f1`](https://github.com/open-visual-regression/open-visual-regression/commit/9ba80f10bf007bd5741f58ca1c5282f88b4e92b6), [`2273afc`](https://github.com/open-visual-regression/open-visual-regression/commit/2273afc3e92f607a538bb5ca7c7f931495b476d1)]:
  - @ovr/queue@0.1.4
  - @ovr/api@0.2.1
  - @ovr/builds@0.1.6
  - @ovr/db@0.2.2
  - @ovr/reviews@0.1.6
  - @ovr/git-status@0.1.4

## 0.5.1

### Patch Changes

- [#220](https://github.com/open-visual-regression/open-visual-regression/pull/220) [`0a18f34`](https://github.com/open-visual-regression/open-visual-regression/commit/0a18f345eaf12488e8d1e8875447e6f05bc01439) Thanks [@tgfischer](https://github.com/tgfischer)! - Fix the builds/projects sidebar showing the main content's loading skeleton instead of its own.

## 0.5.0

### Minor Changes

- [#201](https://github.com/open-visual-regression/open-visual-regression/pull/201) [`f40afc2`](https://github.com/open-visual-regression/open-visual-regression/commit/f40afc28689e5afb1cd1b3c8f795f1e7c930a668) Thanks [@tgfischer](https://github.com/tgfischer)! - Add an all-builds page at `/builds`.

  It lists every build the caller can read, newest first, in the same infinite
  scrolling table the project page uses, and each row links to that build under
  its own project. Build rows now carry the project name in their metadata,
  after the author, and the sidebar's "recent builds" heading links to the new
  page.

  The list, its rows and the projects sidebar now live in `lib/components`,
  shared by both pages; filters and search stay project-scoped for now.

- [#204](https://github.com/open-visual-regression/open-visual-regression/pull/204) [`653118e`](https://github.com/open-visual-regression/open-visual-regression/commit/653118e3d6f0ae0dd81043e156cc3a723a67c14d) Thanks [@tgfischer](https://github.com/tgfischer)! - Filter and search the all-builds page at `/builds`.

  The status, branch and author dropdowns and the search box that the project
  page already had now sit on the all-builds page too, where their options span
  every project in the organization rather than a single one. Filters read from
  and write to the url, so a filtered view stays shareable and survives a
  reload.

  The filters, the search field and their facet popovers move to
  `lib/components`, shared by both pages, alongside the list and rows that moved
  there earlier.

- [#198](https://github.com/open-visual-regression/open-visual-regression/pull/198) [`0bf7208`](https://github.com/open-visual-regression/open-visual-regression/commit/0bf7208ef6b3e14543f78a85fdaf40b3445ab11c) Thanks [@tgfischer](https://github.com/tgfischer)! - Navigate every snapshot from the review page, following the build page's filters.

  Forward/back were pinned to the review tier, so a build made entirely of
  errored, unchanged, or auto-approved snapshots had no navigation at all. The
  navigable set is now whatever the build page is showing — the same filters
  (status, browser, viewport, search) the grid and its count already use, which
  with no filters is every snapshot in the build.

  Reviewing a snapshot under a filter (approving the last "needs review" item,
  say) no longer blanks the controls or shrinks the count out from under the
  reviewer: neighbors come from sort position rather than filter membership, and
  the snapshot being viewed holds its place even once it stops matching.

### Patch Changes

- [#199](https://github.com/open-visual-regression/open-visual-regression/pull/199) [`884bca3`](https://github.com/open-visual-regression/open-visual-regression/commit/884bca36b3ff6f188d4a130a2cc97d385fc94c6d) Thanks [@tgfischer](https://github.com/tgfischer)! - Keep the new api key on screen after it is created.

  Creating a key runs a server action, and Next.js re-renders the settings page
  with its result. For the first key in a project that swaps the "no api keys yet"
  empty state for the table — and the dialog lived inside that empty state, so it
  unmounted along with it. The reveal flashed on screen and vanished before the key
  could be copied, and because the key is only ever shown once it was lost for good.

  The dialog now wraps the whole api keys section instead of sitting next to one
  button, so both the header and empty state triggers open the same dialog and it
  stays open until it is dismissed, whatever the list underneath it does.

- Updated dependencies []:
  - @ovr/ui@0.1.0

## 0.4.1

### Patch Changes

- [#194](https://github.com/open-visual-regression/open-visual-regression/pull/194) [`6b79d4c`](https://github.com/open-visual-regression/open-visual-regression/commit/6b79d4c3e2fd1430e4c762cf26dc1a311358191b) Thanks [@tgfischer](https://github.com/tgfischer)! - Fall back to session auth when the `Authorization` header is not an OVR token.

  An OIDC reverse proxy in front of OVR (oauth2-proxy and friends, configured to
  pass the authorization header) forwards its own `Bearer <id_token>` on every
  request. `callerMiddleware` treated any bearer as an OVR credential, so Better
  Auth rejected the proxy's token and every route behind it — builds, snapshots,
  diffs, and the screenshots served by `storage.getObject` — returned
  `UNAUTHORIZED` for logged-in users. `apiKeyMiddleware` had the same flaw.

  Both now look at the bearer's prefix first: one that is not an OVR token is
  treated as if no bearer were sent, so `callerMiddleware` authenticates the
  session and `apiKeyMiddleware` still reports missing credentials. Validation of
  a bearer that does carry an OVR prefix is unchanged.

- Updated dependencies [[`270db0e`](https://github.com/open-visual-regression/open-visual-regression/commit/270db0e0d44f4b62716df326198c6366b71ee3b3)]:
  - @ovr/db@0.2.1
  - @ovr/builds@0.1.5
  - @ovr/git-status@0.1.3
  - @ovr/queue@0.1.3
  - @ovr/reviews@0.1.5

## 0.4.0

### Minor Changes

- [#186](https://github.com/open-visual-regression/open-visual-regression/pull/186) [`4d82876`](https://github.com/open-visual-regression/open-visual-regression/commit/4d828762aa9e5a8e49345d58f2276d18f3467127) Thanks [@tgfischer](https://github.com/tgfischer)! - Add a personal access token management page under user settings.

  Users can create and revoke `ovr_pat_...` tokens scoped to their own account
  rather than a project, for AI agents and other tools that need to read build
  results without a human relaying them. Unlike project API keys, personal
  access tokens carry the caller's own permissions and are rejected outright by
  any endpoint that requires a specific token type.

### Patch Changes

- Updated dependencies [[`4d82876`](https://github.com/open-visual-regression/open-visual-regression/commit/4d828762aa9e5a8e49345d58f2276d18f3467127), [`bf346a2`](https://github.com/open-visual-regression/open-visual-regression/commit/bf346a26490a2b02589f94ce714dd8ac54cebf94)]:
  - @ovr/api@0.2.0
  - @ovr/db@0.2.0
  - @ovr/ui@0.1.0
  - @ovr/reviews@0.1.4
  - @ovr/builds@0.1.4
  - @ovr/git-status@0.1.2
  - @ovr/queue@0.1.2

## 0.3.3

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

- Updated dependencies [[`37027a0`](https://github.com/open-visual-regression/open-visual-regression/commit/37027a0d7d3df3b87d11a7e47bedac2498838f39), [`dff0593`](https://github.com/open-visual-regression/open-visual-regression/commit/dff059342ca035643a693fb6a459a3d948a451ee)]:
  - @ovr/db@0.1.1
  - @ovr/builds@0.1.3
  - @ovr/api@0.1.1
  - @ovr/git-status@0.1.1
  - @ovr/queue@0.1.1
  - @ovr/reviews@0.1.3

## 0.3.2

### Patch Changes

- [#162](https://github.com/open-visual-regression/open-visual-regression/pull/162) [`9b914ca`](https://github.com/open-visual-regression/open-visual-regression/commit/9b914ca72526a09489160cabe6fd9c224173d300) Thanks [@tgfischer](https://github.com/tgfischer)! - Fit tall snapshots into the space left on screen instead of running them off the bottom of it.

  A snapshot taller than it is wide — a mobile viewport most of all — was rendered
  at the full width of its pane, which left it several screens tall with only a
  sliver of it visible in the split and slider views. From the `lg` breakpoint up,
  each pane now takes the height left below the page header and scales its
  snapshot to fit, anchored to the top left of the dotted backdrop so the panes
  line up with each other. The backdrop keeps the full width of its pane, and a
  narrower screen keeps the full width snapshot and scrolls.

- Updated dependencies []:
  - @ovr/ui@0.0.0

## 0.3.1

### Patch Changes

- [#158](https://github.com/open-visual-regression/open-visual-regression/pull/158) [`a6cb125`](https://github.com/open-visual-regression/open-visual-regression/commit/a6cb1257e46d5e5b4fc0e732a67736da99c5e85a) Thanks [@tgfischer](https://github.com/tgfischer)! - Compare snapshots against their baselines in parallel.

  The diff worker ran at BullMQ's default concurrency of one, so a build's
  snapshots were compared strictly one at a time. Each comparison downloads the
  capture and its baseline from object storage and decodes both PNGs, so on
  remote S3 a large build spent minutes in a queue that used a single core and
  one request at a time.

  It now runs `OVR_DIFF_CONCURRENCY` (default `4`, `worker.diffConcurrency` in
  the chart) comparisons at once. Worker memory scales with it, since each
  comparison holds the capture, its baseline, and the diff image uncompressed.

- [#157](https://github.com/open-visual-regression/open-visual-regression/pull/157) [`fed2be3`](https://github.com/open-visual-regression/open-visual-regression/commit/fed2be3a3af19ae4f7ff3dd764e0905128f33855) Thanks [@tgfischer](https://github.com/tgfischer)! - Download a build's Storybook bundle once per worker instead of once per capture group.

  Capture groups each extracted the build artifact into their own temporary
  directory and deleted it when the group finished, so a build split into 18
  groups pulled the whole bundle out of object storage 18 times. On remote S3
  that download, and the untar behind it, ran before the first screenshot of
  every group.

  Both the extract job and the capture groups now go through the Storybook
  bundle cache the dashboard already used, so a build is fetched once per worker
  and reused. Bundles still in use are exempt from cache eviction, so a capture
  group cannot lose the files its browser is serving. `OVR_STORYBOOK_CACHE_BYTES`
  (`worker.storybookCacheBytes` in the chart) caps what the cache keeps on disk.

- [#160](https://github.com/open-visual-regression/open-visual-regression/pull/160) [`30a88aa`](https://github.com/open-visual-regression/open-visual-regression/commit/30a88aae1a42133119672932be713a42ceba0ee6) Thanks [@tgfischer](https://github.com/tgfischer)! - Keep capturing a group's snapshots while earlier screenshots upload.

  A capture group awaited each screenshot's upload to object storage before it
  rendered the next snapshot, so every snapshot in the build paid the round trip
  to storage in series. Against remote S3 that put minutes of pure network wait
  on the capture path of a large build.

  Uploads now run alongside the next snapshot's render, with at most two in
  flight so a group holds only a bounded number of screenshots in memory. A
  group still finishes every upload before its job completes, and a failed
  upload still errors only its own snapshot and enqueues its diff, so the build
  finalizes rather than hanging. An upload that fails outright, or that is
  interrupted by a worker shutdown, still fails the group so the job is
  retried.

- Updated dependencies [[`fed2be3`](https://github.com/open-visual-regression/open-visual-regression/commit/fed2be3a3af19ae4f7ff3dd764e0905128f33855)]:
  - @ovr/builds@0.1.2
  - @ovr/reviews@0.1.2

## 0.3.0

### Minor Changes

- [#150](https://github.com/open-visual-regression/open-visual-regression/pull/150) [`4913f2c`](https://github.com/open-visual-regression/open-visual-regression/commit/4913f2cd40cc83102df8b67e33de6e6763e1ffc4) Thanks [@tgfischer](https://github.com/tgfischer)! - Name the migration Job after the app version it migrates to.

  The name previously carried `.Release.Revision`, which increments under
  `helm upgrade` but is always `1` when the chart is rendered with
  `helm template` — so under Argo CD every release reused one name.

  `hook-delete-policy: before-hook-creation` deletes the previous Job, and
  `hook-succeeded` only removes Jobs that passed. A constant name therefore
  destroyed a _failed_ migration, and its pod logs, as soon as the next upgrade
  ran. Keying the name to `.Chart.AppVersion` varies per release under both
  Helm and `helm template`, so a failed migration survives the upgrade that
  follows it.

- [#149](https://github.com/open-visual-regression/open-visual-regression/pull/149) [`004cece`](https://github.com/open-visual-regression/open-visual-regression/commit/004cece28ddc4ed536d37b1e334601a57a8e60c8) Thanks [@tgfischer](https://github.com/tgfischer)! - Remove the chart's global `image.digest`.

  `web` and `worker` are different images and cannot share a digest, so a value
  set there produced a valid manifest pointing at the wrong image for at least
  one of them. Digests are pinned per component instead, with `web.image.digest`
  and `worker.image.digest`, which already existed and are unchanged.

  This is breaking for anyone setting `image.digest`. The values schema rejects
  the key, so an upgrade fails with a schema error rather than quietly deploying
  an unpinned image. Global `image.registry`, `image.tag` and `image.pullPolicy`
  are unaffected.

## 0.2.1

### Patch Changes

- [#139](https://github.com/open-visual-regression/open-visual-regression/pull/139) [`81b2201`](https://github.com/open-visual-regression/open-visual-regression/commit/81b220148f98e4e35ac49462af112719c088d1ff) Thanks [@tgfischer](https://github.com/tgfischer)! - Route all remaining logging through the shared application logger.

  better-auth wrote to its own console logger, and the worker, the builds
  retention module and bull-board wrote to `console` directly. That output
  ignored `LOG_LEVEL` and did not match the structured format everything else
  emits. It now goes through `@ovr/logger`.

  The `ovr` CLI and the database migrate script still write to `console`, since
  that output is the program's own interface rather than logging.

- Updated dependencies [[`81b2201`](https://github.com/open-visual-regression/open-visual-regression/commit/81b220148f98e4e35ac49462af112719c088d1ff)]:
  - @ovr/builds@0.1.1
  - @ovr/reviews@0.1.1

## 0.2.0

### Minor Changes

- [#113](https://github.com/open-visual-regression/open-visual-regression/pull/113) [`7dcfe9a`](https://github.com/open-visual-regression/open-visual-regression/commit/7dcfe9a2d85e1096956c6b7616fb97ed5a89ef6d) Thanks [@tgfischer](https://github.com/tgfischer)! - Show the running version in the sidebar, and publish `linux/arm64` images alongside `linux/amd64`.

### Patch Changes

- Updated dependencies []:
  - @ovr/ui@0.0.0
