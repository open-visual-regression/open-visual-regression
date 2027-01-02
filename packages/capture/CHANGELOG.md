# @ovr/capture

## 0.3.48

### Patch Changes

- [#922](https://github.com/open-visual-regression/open-visual-regression/pull/922) [`111e5fc`](https://github.com/open-visual-regression/open-visual-regression/commit/111e5fcc249198b713d308348f5b7c53e8d36b39) Thanks [@tgfischer](https://github.com/tgfischer)! - Changed snapshots on pull requests can be taken a second time, so one that flaked doesn't need review. Set `OVR_SNAPSHOT_RETRY_MAX_PERCENT=10` on the worker to turn it on.

- [#924](https://github.com/open-visual-regression/open-visual-regression/pull/924) [`e058556`](https://github.com/open-visual-regression/open-visual-regression/commit/e0585561fc00ebb019e1ee8ba7fc64d0827915d2) Thanks [@tgfischer](https://github.com/tgfischer)! - With `OVR_SNAPSHOT_RETRY_MAX_PERCENT` set, changed snapshots on the main branch are taken a second time too, so one that flaked doesn't stay the baseline.

- [#921](https://github.com/open-visual-regression/open-visual-regression/pull/921) [`68ae6db`](https://github.com/open-visual-regression/open-visual-regression/commit/68ae6dbe6a225e2006eeecb2bd3210acaefbf9eb) Thanks [@tgfischer](https://github.com/tgfischer)! - A snapshot's logs say when its screenshot was taken while the page was still loading or changing, so it's easier to tell why it looks incomplete.
- Updated dependencies [[`3aa23e5`](https://github.com/open-visual-regression/open-visual-regression/commit/3aa23e52d71ba59bf2fde03bb7fdc76e6b34487b), [`111e5fc`](https://github.com/open-visual-regression/open-visual-regression/commit/111e5fcc249198b713d308348f5b7c53e8d36b39), [`e058556`](https://github.com/open-visual-regression/open-visual-regression/commit/e0585561fc00ebb019e1ee8ba7fc64d0827915d2), [`04ffe77`](https://github.com/open-visual-regression/open-visual-regression/commit/04ffe777ae5aa9df4306dab71c6dfcb42cef07e9), [`0b8f8a1`](https://github.com/open-visual-regression/open-visual-regression/commit/0b8f8a16be6e3adfd2f15e8db38c7f818927bcd6)]:
  - @ovr/db@0.4.32
  - @ovr/builds@0.2.38
  - @ovr/queue@0.4.22
  - @ovr/api@0.5.27
  - @ovr/reviews@0.1.53

## 0.3.47

### Patch Changes

- [#901](https://github.com/open-visual-regression/open-visual-regression/pull/901) [`4b3870f`](https://github.com/open-visual-regression/open-visual-regression/commit/4b3870f0f36eb14244f1632522d7be2add395806) Thanks [@tgfischer](https://github.com/tgfischer)! - Screenshots wait for images that only start loading once an animation ends, so those images are no longer missing from some builds.

- [#900](https://github.com/open-visual-regression/open-visual-regression/pull/900) [`58b1768`](https://github.com/open-visual-regression/open-visual-regression/commit/58b1768920ca18691f931ede317a3946383dc276) Thanks [@tgfischer](https://github.com/tgfischer)! - Screenshots no longer miss a background image that Storybook was still loading as it started, in projects that don't reload between snapshots or use a 1280×720 viewport.

- [#906](https://github.com/open-visual-regression/open-visual-regression/pull/906) [`d775cd6`](https://github.com/open-visual-regression/open-visual-regression/commit/d775cd6ddd02b3a699fbfdd086e188763199ba48) Thanks [@tgfischer](https://github.com/tgfischer)! - Builds no longer stay in progress until they time out when a worker stops right after capturing a snapshot, because the next attempt now compares that snapshot.
- Updated dependencies [[`a85429c`](https://github.com/open-visual-regression/open-visual-regression/commit/a85429c3198598662eeda4c34ea4b0fe18327050), [`4b3870f`](https://github.com/open-visual-regression/open-visual-regression/commit/4b3870f0f36eb14244f1632522d7be2add395806), [`908b908`](https://github.com/open-visual-regression/open-visual-regression/commit/908b90891b652e072feaf4f75bdb02648d2b5272), [`93d5c20`](https://github.com/open-visual-regression/open-visual-regression/commit/93d5c205373bd6c52adf6c5b59a7a0e7a0228424), [`978b1b2`](https://github.com/open-visual-regression/open-visual-regression/commit/978b1b2f99c7ffcd4bc2c1652a2c16a0802b5ad2)]:
  - @ovr/api@0.5.26
  - @ovr/db@0.4.31
  - @ovr/capture-browser@0.0.20
  - @ovr/builds@0.2.37
  - @ovr/reviews@0.1.52
  - @ovr/queue@0.4.21

## 0.3.46

### Patch Changes

- [#881](https://github.com/open-visual-regression/open-visual-regression/pull/881) [`da4a25f`](https://github.com/open-visual-regression/open-visual-regression/commit/da4a25f735ac457add51edea6290e8532fb8e266) Thanks [@tgfischer](https://github.com/tgfischer)! - Snapshots no longer fail when a page logs thousands of messages. The logs keep the first 1,000 console messages and 1,000 page errors, and say how many were dropped.

- [#887](https://github.com/open-visual-regression/open-visual-regression/pull/887) [`0e43965`](https://github.com/open-visual-regression/open-visual-regression/commit/0e43965b9025f04c396fc1ba1409e2e3562c5ea0) Thanks [@tgfischer](https://github.com/tgfischer)! - `--only-affected` with `--base-branch` only takes the snapshots a stacked pull request's own changes can affect, and reuses the rest from its parent build.

- [#884](https://github.com/open-visual-regression/open-visual-regression/pull/884) [`b731b14`](https://github.com/open-visual-regression/open-visual-regression/commit/b731b14167146d5bbe24bfb52f5abecea2310b6f) Thanks [@tgfischer](https://github.com/tgfischer)! - Compare a stacked pull request with its parent build, the build of the pull request below it, by passing `--base-branch`. Each pull request then only shows its own changes.

- [#886](https://github.com/open-visual-regression/open-visual-regression/pull/886) [`2a78fd7`](https://github.com/open-visual-regression/open-visual-regression/commit/2a78fd777332fa5a5c62a11c7af42bb2b9badd21) Thanks [@tgfischer](https://github.com/tgfischer)! - A stacked build waits up to 5 minutes for its parent build to be uploaded. Set `OVR_PARENT_BUILD_WAIT_MINUTES` to change that.

- [#885](https://github.com/open-visual-regression/open-visual-regression/pull/885) [`7eca1ad`](https://github.com/open-visual-regression/open-visual-regression/commit/7eca1adfe6139331820866976a2751250c022796) Thanks [@tgfischer](https://github.com/tgfischer)! - A stacked build waits for its parent build before it's compared, so you can push a whole stack at once.
- Updated dependencies [[`3293486`](https://github.com/open-visual-regression/open-visual-regression/commit/3293486ce6488791cf35085e06a4dc906802324f), [`da4a25f`](https://github.com/open-visual-regression/open-visual-regression/commit/da4a25f735ac457add51edea6290e8532fb8e266), [`aa701a6`](https://github.com/open-visual-regression/open-visual-regression/commit/aa701a68c276258ef703bc8bba4200406272c4a0), [`056e4f1`](https://github.com/open-visual-regression/open-visual-regression/commit/056e4f1e029c38f794094f68443028678095c608), [`347212a`](https://github.com/open-visual-regression/open-visual-regression/commit/347212a4cc77e6282e74b6e2c1114fc292bee6b8), [`4865945`](https://github.com/open-visual-regression/open-visual-regression/commit/4865945c7f8f0f31dbdf87b151125f0d304ae26d), [`0e43965`](https://github.com/open-visual-regression/open-visual-regression/commit/0e43965b9025f04c396fc1ba1409e2e3562c5ea0), [`b731b14`](https://github.com/open-visual-regression/open-visual-regression/commit/b731b14167146d5bbe24bfb52f5abecea2310b6f), [`2a78fd7`](https://github.com/open-visual-regression/open-visual-regression/commit/2a78fd777332fa5a5c62a11c7af42bb2b9badd21), [`7eca1ad`](https://github.com/open-visual-regression/open-visual-regression/commit/7eca1adfe6139331820866976a2751250c022796)]:
  - @ovr/api@0.5.25
  - @ovr/db@0.4.30
  - @ovr/capture-browser@0.0.19
  - @ovr/builds@0.2.36
  - @ovr/queue@0.4.20
  - @ovr/reviews@0.1.51

## 0.3.45

### Patch Changes

- [#847](https://github.com/open-visual-regression/open-visual-regression/pull/847) [`fe9d5a6`](https://github.com/open-visual-regression/open-visual-regression/commit/fe9d5a680e97e854dad6b81177e62d6b3663bfd9) Thanks [@tgfischer](https://github.com/tgfischer)! - **view code** on the snapshot page opens the snapshot's code on GitHub. It shows for builds uploaded with this CLI version or newer, in projects with a git integration.
- Updated dependencies [[`fe9d5a6`](https://github.com/open-visual-regression/open-visual-regression/commit/fe9d5a680e97e854dad6b81177e62d6b3663bfd9)]:
  - @ovr/api@0.5.24
  - @ovr/builds@0.2.35
  - @ovr/db@0.4.29
  - @ovr/queue@0.4.19
  - @ovr/storybook-compat@0.4.6
  - @ovr/reviews@0.1.50
  - @ovr/capture-browser@0.0.18

## 0.3.44

### Patch Changes

- [#835](https://github.com/open-visual-regression/open-visual-regression/pull/835) [`64c9143`](https://github.com/open-visual-regression/open-visual-regression/commit/64c9143d633a073f1cf12682cd70ae0d9f6c7d3e) Thanks [@tgfischer](https://github.com/tgfischer)! - Builds no longer capture and list every snapshot twice when the worker restarts or loses its database connection while preparing them.

- [#834](https://github.com/open-visual-regression/open-visual-regression/pull/834) [`41b3c41`](https://github.com/open-visual-regression/open-visual-regression/commit/41b3c410ce850013de113e778ffdac9fbee24514) Thanks [@tgfischer](https://github.com/tgfischer)! - Builds with more than about 3,800 snapshots no longer fail before anything is captured.

- [#840](https://github.com/open-visual-regression/open-visual-regression/pull/840) [`feb6128`](https://github.com/open-visual-regression/open-visual-regression/commit/feb61280315f755d9bcbcfdb49e6fd76c6ebcab1) Thanks [@tgfischer](https://github.com/tgfischer)! - The overview page charts how long snapshots take each day, starting from this version. Upgrading runs a quick migration that adds two tables.

- [#833](https://github.com/open-visual-regression/open-visual-regression/pull/833) [`e0b1102`](https://github.com/open-visual-regression/open-visual-regression/commit/e0b1102f9df07c9bad3cdccb722e7bdf288f1336) Thanks [@tgfischer](https://github.com/tgfischer)! - Each snapshot now records how long it took. Upgrading runs a quick migration that adds a column to the snapshots table.
- Updated dependencies [[`b80057c`](https://github.com/open-visual-regression/open-visual-regression/commit/b80057cb3c2926251ce8870cda854d7fe6b39b8c), [`64c9143`](https://github.com/open-visual-regression/open-visual-regression/commit/64c9143d633a073f1cf12682cd70ae0d9f6c7d3e), [`41b3c41`](https://github.com/open-visual-regression/open-visual-regression/commit/41b3c410ce850013de113e778ffdac9fbee24514), [`feb6128`](https://github.com/open-visual-regression/open-visual-regression/commit/feb61280315f755d9bcbcfdb49e6fd76c6ebcab1), [`e49aa1d`](https://github.com/open-visual-regression/open-visual-regression/commit/e49aa1df964328946de1edf7ab4a963e7faf4ed0), [`e0b1102`](https://github.com/open-visual-regression/open-visual-regression/commit/e0b1102f9df07c9bad3cdccb722e7bdf288f1336)]:
  - @ovr/db@0.4.28
  - @ovr/api@0.5.23
  - @ovr/builds@0.2.34
  - @ovr/queue@0.4.18
  - @ovr/reviews@0.1.49

## 0.3.43

### Patch Changes

- [#829](https://github.com/open-visual-regression/open-visual-regression/pull/829) [`2ac09b3`](https://github.com/open-visual-regression/open-visual-regression/commit/2ac09b3f62814a9351bba1b870d938b0bc71e3d0) Thanks [@tgfischer](https://github.com/tgfischer)! - The overview page also charts the snapshots processed per hour over the past three days. It starts empty and fills in as builds finish after you upgrade.

- [#795](https://github.com/open-visual-regression/open-visual-regression/pull/795) [`65c14d7`](https://github.com/open-visual-regression/open-visual-regression/commit/65c14d72bccf0aad6cc5706443d9675499f83226) Thanks [@tgfischer](https://github.com/tgfischer)! - Diffs catch color changes they used to miss, like white turning pale yellow or a green getting darker. Some snapshots that passed before may now need review.

- [#794](https://github.com/open-visual-regression/open-visual-regression/pull/794) [`1874c6c`](https://github.com/open-visual-regression/open-visual-regression/commit/1874c6c851971e1ae34dad7a982747a1d5029491) Thanks [@tgfischer](https://github.com/tgfischer)! - Captures run on Playwright 1.66 and its newer Chromium. Some snapshots may change once where the new browser draws them differently.
- Updated dependencies [[`59287d2`](https://github.com/open-visual-regression/open-visual-regression/commit/59287d29c32f3e0611dde76d5915f5729b361399), [`a549616`](https://github.com/open-visual-regression/open-visual-regression/commit/a5496168ebfac5c8ae7fb3f5925c0852e51db4f6), [`fc7dbac`](https://github.com/open-visual-regression/open-visual-regression/commit/fc7dbac9353d824104b9f0088ac015947e9f47a1), [`df628d4`](https://github.com/open-visual-regression/open-visual-regression/commit/df628d4efe2b828163db01e1ca4c09e0ea4caae0), [`22ea509`](https://github.com/open-visual-regression/open-visual-regression/commit/22ea509940b5aa08657fd17c144c95ab74c3051a), [`2ac09b3`](https://github.com/open-visual-regression/open-visual-regression/commit/2ac09b3f62814a9351bba1b870d938b0bc71e3d0), [`65c14d7`](https://github.com/open-visual-regression/open-visual-regression/commit/65c14d72bccf0aad6cc5706443d9675499f83226), [`1874c6c`](https://github.com/open-visual-regression/open-visual-regression/commit/1874c6c851971e1ae34dad7a982747a1d5029491), [`1699a22`](https://github.com/open-visual-regression/open-visual-regression/commit/1699a220d59d272450c8670dd848c89efead3d55), [`f444432`](https://github.com/open-visual-regression/open-visual-regression/commit/f444432bbe005ec4e38fc749d086ae220007cade), [`f14b41b`](https://github.com/open-visual-regression/open-visual-regression/commit/f14b41b8e8f29b9b33c2c7347947e75c952c195e), [`c4f03a6`](https://github.com/open-visual-regression/open-visual-regression/commit/c4f03a60b9947d2946e104a3182c5a8029be749a)]:
  - @ovr/queue@0.4.17
  - @ovr/api@0.5.22
  - @ovr/db@0.4.27
  - @ovr/builds@0.2.33
  - @ovr/diff-analysis@0.0.5
  - @ovr/capture-browser@0.0.17
  - @ovr/reviews@0.1.48

## 0.3.42

### Patch Changes

- [#766](https://github.com/open-visual-regression/open-visual-regression/pull/766) [`07870f6`](https://github.com/open-visual-regression/open-visual-regression/commit/07870f666ef6f72d00ef1826bddc152d3ca3e078) Thanks [@tgfischer](https://github.com/tgfischer)! - `ovr.config` groups diff settings under `diff`: `diff.threshold` replaces the deprecated `diffThreshold`, which still works with a warning, and `diff.highlight` replaces the organization's diff highlight for a build.

- [#767](https://github.com/open-visual-regression/open-visual-regression/pull/767) [`db1a99d`](https://github.com/open-visual-regression/open-visual-regression/commit/db1a99d0571ee22f5e053a711f283ccff06fc2f9) Thanks [@tgfischer](https://github.com/tgfischer)! - The organization's diff highlight setting under **Settings → Builds** is removed. Diff images now default to smart, which outlines each element that changed. To keep marking every changed pixel, set `diff: { highlight: "exact" }` in `ovr.config`, or `parameters.ovr.diff.highlight` on a story.

- [#765](https://github.com/open-visual-regression/open-visual-regression/pull/765) [`7d72993`](https://github.com/open-visual-regression/open-visual-regression/commit/7d72993f0961959160f15a742ec8d0d4bc4c554b) Thanks [@tgfischer](https://github.com/tgfischer)! - Stories can set `parameters.ovr.diff.highlight` to `"exact"` or `"smart"` to replace the organization's diff highlight. `parameters.ovr.diff.threshold` replaces the deprecated `diffThreshold`, which still works.
- Updated dependencies [[`1de5d7e`](https://github.com/open-visual-regression/open-visual-regression/commit/1de5d7e3a10596a84b4bd8ed8b138e7c0c2a65e4), [`07870f6`](https://github.com/open-visual-regression/open-visual-regression/commit/07870f666ef6f72d00ef1826bddc152d3ca3e078), [`c57184e`](https://github.com/open-visual-regression/open-visual-regression/commit/c57184eaf8b7ba8f2d96c6044faba3938e4f426c), [`db1a99d`](https://github.com/open-visual-regression/open-visual-regression/commit/db1a99d0571ee22f5e053a711f283ccff06fc2f9), [`c80dc03`](https://github.com/open-visual-regression/open-visual-regression/commit/c80dc030c973aa6d1be0f8e6b75a00898c208429), [`7d72993`](https://github.com/open-visual-regression/open-visual-regression/commit/7d72993f0961959160f15a742ec8d0d4bc4c554b)]:
  - @ovr/api@0.5.21
  - @ovr/db@0.4.26
  - @ovr/builds@0.2.32
  - @ovr/capture-browser@0.0.16
  - @ovr/queue@0.4.16
  - @ovr/storage@0.1.5
  - @ovr/diff-analysis@0.0.4
  - @ovr/storybook-compat@0.4.5
  - @ovr/reviews@0.1.47

## 0.3.41

### Patch Changes

- [#759](https://github.com/open-visual-regression/open-visual-regression/pull/759) [`75a9432`](https://github.com/open-visual-regression/open-visual-regression/commit/75a94324f772fda80c9a623c1d7ffa7238d84220) Thanks [@tgfischer](https://github.com/tgfischer)! - A story that fails to capture or render keeps showing the baseline it was compared against, instead of showing as new once a later build replaces that baseline.
- Updated dependencies [[`08ec634`](https://github.com/open-visual-regression/open-visual-regression/commit/08ec634ccf203139af21146b56431a1a2960ab60)]:
  - @ovr/db@0.4.25
  - @ovr/builds@0.2.31
  - @ovr/queue@0.4.15
  - @ovr/reviews@0.1.46

## 0.3.40

### Patch Changes

- [#732](https://github.com/open-visual-regression/open-visual-regression/pull/732) [`e44e868`](https://github.com/open-visual-regression/open-visual-regression/commit/e44e868d69904e015ca74696028d9a6b9b11f1c8) Thanks [@tgfischer](https://github.com/tgfischer)! - Set `reducedMotion: true` in `ovr.config` or a story's `parameters.ovr` to capture with `prefers-reduced-motion: reduce`, so components that honor it no longer differ between captures because of their animations.
- Updated dependencies [[`9dd35df`](https://github.com/open-visual-regression/open-visual-regression/commit/9dd35df7a567610121a077732036e1e990debc0c), [`c963c22`](https://github.com/open-visual-regression/open-visual-regression/commit/c963c2283785585c1c09d2a6d624038c329e8966), [`f6b781d`](https://github.com/open-visual-regression/open-visual-regression/commit/f6b781db562a75c48db4769b1fda33c122edc135), [`6e0ed81`](https://github.com/open-visual-regression/open-visual-regression/commit/6e0ed8103277260a1d59e3e55ac4562ca52da003), [`2f7dce8`](https://github.com/open-visual-regression/open-visual-regression/commit/2f7dce800370e01bca8da8beef143fae4e28ea44), [`28ee9c4`](https://github.com/open-visual-regression/open-visual-regression/commit/28ee9c4e77d20ecc2aaf50c0fc4ad263f09406ea), [`e44e868`](https://github.com/open-visual-regression/open-visual-regression/commit/e44e868d69904e015ca74696028d9a6b9b11f1c8), [`3213be9`](https://github.com/open-visual-regression/open-visual-regression/commit/3213be94e418b84d600ee9d01e1f09700c1c8a24), [`2f353ba`](https://github.com/open-visual-regression/open-visual-regression/commit/2f353baf7cdc7a70e2df112e40b14e0568d162dc), [`03dcfa1`](https://github.com/open-visual-regression/open-visual-regression/commit/03dcfa1ac0b46df7afa82c25b39972b00fa8e415)]:
  - @ovr/db@0.4.24
  - @ovr/api@0.5.20
  - @ovr/capture-browser@0.0.15
  - @ovr/storybook-compat@0.4.4
  - @ovr/builds@0.2.30
  - @ovr/reviews@0.1.45
  - @ovr/queue@0.4.14

## 0.3.39

### Patch Changes

- [#726](https://github.com/open-visual-regression/open-visual-regression/pull/726) [`8f65a15`](https://github.com/open-visual-regression/open-visual-regression/commit/8f65a1514268392d86453a7e996a2e4fb803b455) Thanks [@tgfischer](https://github.com/tgfischer)! - In Chromium, a responsive image (`srcset`) no longer shows a larger size an earlier story loaded in place of the one that fits its viewport. Snapshots with responsive images may change once.
- Updated dependencies [[`8f65a15`](https://github.com/open-visual-regression/open-visual-regression/commit/8f65a1514268392d86453a7e996a2e4fb803b455), [`8f65a15`](https://github.com/open-visual-regression/open-visual-regression/commit/8f65a1514268392d86453a7e996a2e4fb803b455)]:
  - @ovr/capture-browser@0.0.14

## 0.3.38

### Patch Changes

- [#718](https://github.com/open-visual-regression/open-visual-regression/pull/718) [`f8140cb`](https://github.com/open-visual-regression/open-visual-regression/commit/f8140cb8a52fffe2e6650cdeacaf0af618bccc15) Thanks [@tgfischer](https://github.com/tgfischer)! - Changing `deviceScaleFactor` no longer marks every snapshot as changed. Snapshots are compared against baselines taken at another scale at the lower of the two scales, so only real changes are highlighted.
- Updated dependencies [[`f8140cb`](https://github.com/open-visual-regression/open-visual-regression/commit/f8140cb8a52fffe2e6650cdeacaf0af618bccc15), [`23333d5`](https://github.com/open-visual-regression/open-visual-regression/commit/23333d503492146439b65d4f34551266f36ac959), [`ba9518f`](https://github.com/open-visual-regression/open-visual-regression/commit/ba9518f1f615e2b61be323d074ff5bbf00c2fe9b)]:
  - @ovr/db@0.4.23
  - @ovr/api@0.5.19
  - @ovr/storage@0.1.4
  - @ovr/builds@0.2.29
  - @ovr/queue@0.4.13
  - @ovr/reviews@0.1.44
  - @ovr/capture-browser@0.0.13

## 0.3.37

### Patch Changes

- [#711](https://github.com/open-visual-regression/open-visual-regression/pull/711) [`c36ae3c`](https://github.com/open-visual-regression/open-visual-regression/commit/c36ae3c5a448c11b0c30ae287296b8052dbce351) Thanks [@tgfischer](https://github.com/tgfischer)! - Set `deviceScaleFactor` in `ovr.config.ts` (1 to 3) for sharper snapshots, shown at the same size in the snapshot viewer. Changing it changes every snapshot once.
- Updated dependencies [[`6ee8ad0`](https://github.com/open-visual-regression/open-visual-regression/commit/6ee8ad0754a39979560a7deaf1dd0c5c4aeec400), [`c36ae3c`](https://github.com/open-visual-regression/open-visual-regression/commit/c36ae3c5a448c11b0c30ae287296b8052dbce351), [`93e9cde`](https://github.com/open-visual-regression/open-visual-regression/commit/93e9cdef9a041c266e67d9ff5cd52439e2cb4c62), [`2e1a059`](https://github.com/open-visual-regression/open-visual-regression/commit/2e1a059607b72092793500c06e367b57a32cd9d1), [`8e9b5bc`](https://github.com/open-visual-regression/open-visual-regression/commit/8e9b5bc0dceefe3fe96cabe76aeb6168d5edda6e), [`5832fc0`](https://github.com/open-visual-regression/open-visual-regression/commit/5832fc07ec1f3872f60bc0e887562020ec77f234), [`4afef03`](https://github.com/open-visual-regression/open-visual-regression/commit/4afef03d8e89a081fd44f79ab6d7ce0b276abf16)]:
  - @ovr/db@0.4.22
  - @ovr/api@0.5.18
  - @ovr/builds@0.2.28
  - @ovr/queue@0.4.12
  - @ovr/storybook-compat@0.4.3
  - @ovr/reviews@0.1.43
  - @ovr/capture-browser@0.0.12

## 0.3.36

### Patch Changes

- Updated dependencies [[`54e9ad9`](https://github.com/open-visual-regression/open-visual-regression/commit/54e9ad92f92e4da8c19ad8f54315f3a66f476ab8)]:
  - @ovr/api@0.5.17
  - @ovr/builds@0.2.27
  - @ovr/reviews@0.1.42

## 0.3.35

### Patch Changes

- Updated dependencies [[`17f0aef`](https://github.com/open-visual-regression/open-visual-regression/commit/17f0aefcf5ea5f2c8293e0e8624b81b8ec7adfe2)]:
  - @ovr/db@0.4.21
  - @ovr/builds@0.2.26
  - @ovr/queue@0.4.11
  - @ovr/reviews@0.1.41

## 0.3.34

### Patch Changes

- [#682](https://github.com/open-visual-regression/open-visual-regression/pull/682) [`922055b`](https://github.com/open-visual-regression/open-visual-regression/commit/922055b404590ec04762b8af5993f0ee42082c75) Thanks [@tgfischer](https://github.com/tgfischer)! - **Reload page between screenshots** no longer reloads when only the viewport changes, and clears cookies and storage instead, so captures take about as long as they did before reloading was added.
- Updated dependencies [[`f603814`](https://github.com/open-visual-regression/open-visual-regression/commit/f60381443210b09c406f9a1a8e9ad0f38a2f337f), [`33ba91d`](https://github.com/open-visual-regression/open-visual-regression/commit/33ba91d443e421b162cf935ca13b0581b6a27282), [`922055b`](https://github.com/open-visual-regression/open-visual-regression/commit/922055b404590ec04762b8af5993f0ee42082c75)]:
  - @ovr/builds@0.2.25
  - @ovr/queue@0.4.10
  - @ovr/api@0.5.16
  - @ovr/db@0.4.20
  - @ovr/reviews@0.1.40

## 0.3.33

### Patch Changes

- [#676](https://github.com/open-visual-regression/open-visual-regression/pull/676) [`161e8f4`](https://github.com/open-visual-regression/open-visual-regression/commit/161e8f42450600a6069b4f887a812f84987b0657) Thanks [@tgfischer](https://github.com/tgfischer)! - Projects can turn off **reload page between screenshots** in their settings to capture about a third faster, at the risk of one story's state changing the next story's snapshot.

- [#606](https://github.com/open-visual-regression/open-visual-regression/pull/606) [`b07b1d3`](https://github.com/open-visual-regression/open-visual-regression/commit/b07b1d32db093c350d89ee80d50e2d0889da8351) Thanks [@tgfischer](https://github.com/tgfischer)! - Storybook reloads before each snapshot, at the snapshot's viewport and with cookies and storage cleared, so a story no longer picks up mocks or state from the story captured before it. Captures take longer, and affected snapshots may change once.
- Updated dependencies [[`9dbf4c8`](https://github.com/open-visual-regression/open-visual-regression/commit/9dbf4c8712b36b15d2f6f3a20161c5c78473a8a4), [`2bc1a67`](https://github.com/open-visual-regression/open-visual-regression/commit/2bc1a6736b7c5f527504b63bbaaa5a042ab04331), [`d408f09`](https://github.com/open-visual-regression/open-visual-regression/commit/d408f09f15e0bc37f2a8e75a9c26ebd4b3601647), [`37bcf39`](https://github.com/open-visual-regression/open-visual-regression/commit/37bcf39fc265fe860ae89899551668277226ba5c), [`161e8f4`](https://github.com/open-visual-regression/open-visual-regression/commit/161e8f42450600a6069b4f887a812f84987b0657), [`d54cd62`](https://github.com/open-visual-regression/open-visual-regression/commit/d54cd62dd192f0c8584770c6a5cf2ba1d90232f5)]:
  - @ovr/capture-browser@0.0.11
  - @ovr/db@0.4.19
  - @ovr/api@0.5.15
  - @ovr/builds@0.2.24
  - @ovr/queue@0.4.9
  - @ovr/reviews@0.1.39

## 0.3.32

### Patch Changes

- [#620](https://github.com/open-visual-regression/open-visual-regression/pull/620) [`bcda299`](https://github.com/open-visual-regression/open-visual-regression/commit/bcda299d2ae214c9c46976aa8507491ac254bcb4) Thanks [@tgfischer](https://github.com/tgfischer)! - Rebuilding a main-branch build no longer marks every snapshot unchanged. Snapshots the original build auto-approved are auto-approved again.
- Updated dependencies [[`bcda299`](https://github.com/open-visual-regression/open-visual-regression/commit/bcda299d2ae214c9c46976aa8507491ac254bcb4), [`dd4a79e`](https://github.com/open-visual-regression/open-visual-regression/commit/dd4a79e4eb84ee145f5bd9dfd5d0d09f997ad895), [`138e3e6`](https://github.com/open-visual-regression/open-visual-regression/commit/138e3e63294ba3ae9b2138bc340ac3690bd5bede)]:
  - @ovr/reviews@0.1.38
  - @ovr/api@0.5.14
  - @ovr/db@0.4.18
  - @ovr/builds@0.2.23
  - @ovr/queue@0.4.8

## 0.3.31

### Patch Changes

- Updated dependencies [[`47f2f1b`](https://github.com/open-visual-regression/open-visual-regression/commit/47f2f1bf7558f1837c52532e003621b655eee932), [`80b9953`](https://github.com/open-visual-regression/open-visual-regression/commit/80b99539bf56c05bda76e7efd44bcbd7beac19c3), [`eb05f42`](https://github.com/open-visual-regression/open-visual-regression/commit/eb05f422834ad8df0c7c3338bd51ef8279c06a71)]:
  - @ovr/db@0.4.17
  - @ovr/builds@0.2.22
  - @ovr/reviews@0.1.37
  - @ovr/api@0.5.13
  - @ovr/queue@0.4.7

## 0.3.30

### Patch Changes

- [#642](https://github.com/open-visual-regression/open-visual-regression/pull/642) [`af99b1b`](https://github.com/open-visual-regression/open-visual-regression/commit/af99b1bc38821be0724272761d8e895a174ab0cf) Thanks [@tgfischer](https://github.com/tgfischer)! - **smart (beta)** diffs outline each element that changed, using a layout captures now store beside each screenshot. Set `OVR_DIFF_ENGINE=image` to keep the previous smart highlight.

- [#623](https://github.com/open-visual-regression/open-visual-regression/pull/623) [`a422f44`](https://github.com/open-visual-regression/open-visual-regression/commit/a422f44c0f1627539381040d76bb550dd34f4a09) Thanks [@tgfischer](https://github.com/tgfischer)! - Diffs tint removed or changed content red on the baseline and added or changed content green on the new snapshot, so moved content and changed spacing read like a code diff. Diffs from before the upgrade keep one overlay.
- Updated dependencies [[`95ba77d`](https://github.com/open-visual-regression/open-visual-regression/commit/95ba77d4920f66731b01f7fdb9c25a13cd44b6d7), [`af99b1b`](https://github.com/open-visual-regression/open-visual-regression/commit/af99b1bc38821be0724272761d8e895a174ab0cf), [`a422f44`](https://github.com/open-visual-regression/open-visual-regression/commit/a422f44c0f1627539381040d76bb550dd34f4a09), [`3e11bb0`](https://github.com/open-visual-regression/open-visual-regression/commit/3e11bb01c2fdfd2b067e273a23c8322a78e65dd4)]:
  - @ovr/api@0.5.12
  - @ovr/db@0.4.16
  - @ovr/capture-browser@0.0.10
  - @ovr/diff-analysis@0.0.3
  - @ovr/builds@0.2.21
  - @ovr/reviews@0.1.36
  - @ovr/queue@0.4.6

## 0.3.29

### Patch Changes

- [#616](https://github.com/open-visual-regression/open-visual-regression/pull/616) [`565bff6`](https://github.com/open-visual-regression/open-visual-regression/commit/565bff6b7fd39fe42f387d8d442e51f5a322921a) Thanks [@tgfischer](https://github.com/tgfischer)! - Diff images highlight content that moved because the spacing above it changed, like a margin that shrank, instead of showing a red bar at the bottom of the screenshot.
- Updated dependencies [[`89b938f`](https://github.com/open-visual-regression/open-visual-regression/commit/89b938f07ab0358db90702b46a3d1c115601103e), [`565bff6`](https://github.com/open-visual-regression/open-visual-regression/commit/565bff6b7fd39fe42f387d8d442e51f5a322921a), [`a82d0ec`](https://github.com/open-visual-regression/open-visual-regression/commit/a82d0ec010544b066ba0abb18a59745690e73645)]:
  - @ovr/api@0.5.11
  - @ovr/diff-analysis@0.0.2
  - @ovr/builds@0.2.20
  - @ovr/reviews@0.1.35

## 0.3.28

### Patch Changes

- [#589](https://github.com/open-visual-regression/open-visual-regression/pull/589) [`3afcaea`](https://github.com/open-visual-regression/open-visual-regression/commit/3afcaeaad55b57de120525e896376edf6fdba27a) Thanks [@tgfischer](https://github.com/tgfischer)! - Diff images now highlight only what changed. Content pushed down or sideways by a change is no longer painted red.

- [#589](https://github.com/open-visual-regression/open-visual-regression/pull/589) [`3afcaea`](https://github.com/open-visual-regression/open-visual-regression/commit/3afcaeaad55b57de120525e896376edf6fdba27a) Thanks [@tgfischer](https://github.com/tgfischer)! - Admins can choose how diff images highlight changes under **Settings → Builds**. Pick **exact** to highlight every changed pixel, as before.
- Updated dependencies [[`3afcaea`](https://github.com/open-visual-regression/open-visual-regression/commit/3afcaeaad55b57de120525e896376edf6fdba27a), [`3afcaea`](https://github.com/open-visual-regression/open-visual-regression/commit/3afcaeaad55b57de120525e896376edf6fdba27a), [`a595146`](https://github.com/open-visual-regression/open-visual-regression/commit/a5951469d4cba901ffe86b3ba663c242c9d51ee4), [`822d673`](https://github.com/open-visual-regression/open-visual-regression/commit/822d673580a88151e869b38dc22106bc41147e1f), [`1ba9b95`](https://github.com/open-visual-regression/open-visual-regression/commit/1ba9b95574a1e7c562f9a1ba9f83ac4f43bf08e7)]:
  - @ovr/diff-analysis@0.0.1
  - @ovr/api@0.5.10
  - @ovr/db@0.4.15
  - @ovr/builds@0.2.19
  - @ovr/reviews@0.1.34
  - @ovr/queue@0.4.5

## 0.3.27

### Patch Changes

- [#603](https://github.com/open-visual-regression/open-visual-regression/pull/603) [`26e7685`](https://github.com/open-visual-regression/open-visual-regression/commit/26e7685d5cb19d51c74e665d1b8c0ff4034e1def) Thanks [@tgfischer](https://github.com/tgfischer)! - Comparing snapshots against their baseline is several times faster, so large builds clear the review queue sooner. Diff images are also smaller.

## 0.3.26

### Patch Changes

- [#596](https://github.com/open-visual-regression/open-visual-regression/pull/596) [`4690df1`](https://github.com/open-visual-regression/open-visual-regression/commit/4690df1c69f03c4a8d6b73c287d1b04e1b8caaab) Thanks [@tgfischer](https://github.com/tgfischer)! - `ovr_snapshots_captured_total` counts snapshots whose page failed, such as a failing interaction, as `render_error` instead of `success`, and `ovr_diffs_compared_total` counts diffs skipped for that reason as `render_error` instead of `error`. Worker logs include the failure's kind and message, and log render timeouts as warnings.
- Updated dependencies [[`4690df1`](https://github.com/open-visual-regression/open-visual-regression/commit/4690df1c69f03c4a8d6b73c287d1b04e1b8caaab), [`2ae3015`](https://github.com/open-visual-regression/open-visual-regression/commit/2ae3015eebfe913bcfe8cbdb8e3ee150032e9486)]:
  - @ovr/capture-browser@0.0.9
  - @ovr/logger@0.1.1
  - @ovr/builds@0.2.18
  - @ovr/db@0.4.14
  - @ovr/metrics@0.1.2
  - @ovr/queue@0.4.4
  - @ovr/reviews@0.1.33
  - @ovr/storage@0.1.3

## 0.3.25

### Patch Changes

- Updated dependencies [[`80bab2d`](https://github.com/open-visual-regression/open-visual-regression/commit/80bab2d587d816b11e9d15c080c1ffc815cf5c78)]:
  - @ovr/builds@0.2.17
  - @ovr/db@0.4.13
  - @ovr/reviews@0.1.32
  - @ovr/queue@0.4.3

## 0.3.24

### Patch Changes

- Updated dependencies [[`f2cdf08`](https://github.com/open-visual-regression/open-visual-regression/commit/f2cdf089f02bb377005b06d6780c0db7ec97e9ad), [`4b4760a`](https://github.com/open-visual-regression/open-visual-regression/commit/4b4760aeed815484daae115685e30d7ed128f297), [`54bc735`](https://github.com/open-visual-regression/open-visual-regression/commit/54bc735e56c108919283cd3c90897c65010a64a0)]:
  - @ovr/db@0.4.12
  - @ovr/builds@0.2.16
  - @ovr/reviews@0.1.31
  - @ovr/queue@0.4.2

## 0.3.23

### Patch Changes

- [#518](https://github.com/open-visual-regression/open-visual-regression/pull/518) [`a5de392`](https://github.com/open-visual-regression/open-visual-regression/commit/a5de392712d79a710a8cb0620ee083e9fa4705f4) Thanks [@tgfischer](https://github.com/tgfischer)! - Skipped snapshots show the baseline they keep in snapshot grids instead of "no preview". Upgrading adds a column and index to snapshots; snapshots skipped earlier are unchanged.

- Updated dependencies [[`a5de392`](https://github.com/open-visual-regression/open-visual-regression/commit/a5de392712d79a710a8cb0620ee083e9fa4705f4)]:
  - @ovr/db@0.4.11
  - @ovr/reviews@0.1.30
  - @ovr/builds@0.2.15
  - @ovr/queue@0.4.1

## 0.3.22

### Patch Changes

- [#503](https://github.com/open-visual-regression/open-visual-regression/pull/503) [`262896c`](https://github.com/open-visual-regression/open-visual-regression/commit/262896c9d13281d663b35043d978cf28d3577d20) Thanks [@tgfischer](https://github.com/tgfischer)! - New metrics show how long builds of each size wait to start capturing, where capture time goes, and how busy capture workers are. See the metrics docs for the full list.

- [#506](https://github.com/open-visual-regression/open-visual-regression/pull/506) [`b878f4b`](https://github.com/open-visual-regression/open-visual-regression/commit/b878f4b37b5b0d6b0a0a6f00aca707d18293ffb2) Thanks [@tgfischer](https://github.com/tgfischer)! - Capture stops waiting for a request after 5 seconds instead of 15. Set `OVR_CAPTURE_REQUEST_TIMEOUT_MS=15000` on the worker to keep the previous limit.

- [#505](https://github.com/open-visual-regression/open-visual-regression/pull/505) [`cdc9485`](https://github.com/open-visual-regression/open-visual-regression/commit/cdc9485f1edadb4a2005e0c1c90b3b30248defb9) Thanks [@tgfischer](https://github.com/tgfischer)! - A snapshot's logs now list any request that never finished loading, so you can find the broken URLs its screenshot may be missing.

- Updated dependencies [[`262896c`](https://github.com/open-visual-regression/open-visual-regression/commit/262896c9d13281d663b35043d978cf28d3577d20), [`760dd6b`](https://github.com/open-visual-regression/open-visual-regression/commit/760dd6b606563e58e2ffd6653a771d7794f064c4), [`b878f4b`](https://github.com/open-visual-regression/open-visual-regression/commit/b878f4b37b5b0d6b0a0a6f00aca707d18293ffb2), [`d1e0df9`](https://github.com/open-visual-regression/open-visual-regression/commit/d1e0df997134d11a400af9b19ef73e5dcfdb9946), [`00c28b4`](https://github.com/open-visual-regression/open-visual-regression/commit/00c28b42590817756c2fd1ccc742a57abd62f22e), [`cdc9485`](https://github.com/open-visual-regression/open-visual-regression/commit/cdc9485f1edadb4a2005e0c1c90b3b30248defb9), [`8bec07e`](https://github.com/open-visual-regression/open-visual-regression/commit/8bec07ed623a5324f219f867a469cdf4f8298668), [`35a89cd`](https://github.com/open-visual-regression/open-visual-regression/commit/35a89cdeba96008d143a4a745e614e25170fa017)]:
  - @ovr/builds@0.2.14
  - @ovr/metrics@0.1.1
  - @ovr/db@0.4.10
  - @ovr/queue@0.4.0
  - @ovr/capture-browser@0.0.8
  - @ovr/reviews@0.1.29
  - @ovr/storage@0.1.2

## 0.3.21

### Patch Changes

- Updated dependencies [[`1ce7c07`](https://github.com/open-visual-regression/open-visual-regression/commit/1ce7c073cc1af4371be0cc4529f7a17a4ab29487)]:
  - @ovr/db@0.4.9
  - @ovr/builds@0.2.13
  - @ovr/queue@0.3.1
  - @ovr/reviews@0.1.28

## 0.3.20

### Patch Changes

- [#493](https://github.com/open-visual-regression/open-visual-regression/pull/493) [`dfd4571`](https://github.com/open-visual-regression/open-visual-regression/commit/dfd457143f8fddcfbdfc981d8c0e244fe7f3a358) Thanks [@tgfischer](https://github.com/tgfischer)! - Branch builds are compared against main at their merge base, so changes main made after the branch was cut no longer show up as the branch's own. This needs the full git history (`fetch-depth: 0`).

- Updated dependencies [[`f487ace`](https://github.com/open-visual-regression/open-visual-regression/commit/f487acea37219c51971d0e7e1c49105010f8fbbf), [`76aff77`](https://github.com/open-visual-regression/open-visual-regression/commit/76aff77e121d44d4f776a1147bac5563074dba78), [`dfd4571`](https://github.com/open-visual-regression/open-visual-regression/commit/dfd457143f8fddcfbdfc981d8c0e244fe7f3a358), [`74b77e8`](https://github.com/open-visual-regression/open-visual-regression/commit/74b77e87cef549db2931d5eb2253a54c74d9e003), [`86af061`](https://github.com/open-visual-regression/open-visual-regression/commit/86af0617a3af2c134c8f3942800c139e12649455), [`ae2504c`](https://github.com/open-visual-regression/open-visual-regression/commit/ae2504ccd335bdb4e213982749565e89baf4d2a9), [`479d610`](https://github.com/open-visual-regression/open-visual-regression/commit/479d61032e7f4c6a5c7cf446ef412f4caafe4daa), [`4972a24`](https://github.com/open-visual-regression/open-visual-regression/commit/4972a24b5ad6dfd46eb2d1cf9f9464f61c1bbf5c)]:
  - @ovr/db@0.4.8
  - @ovr/queue@0.3.0
  - @ovr/builds@0.2.12
  - @ovr/reviews@0.1.27
  - @ovr/storage@0.1.1
  - @ovr/capture-browser@0.0.7

## 0.3.19

### Patch Changes

- [#470](https://github.com/open-visual-regression/open-visual-regression/pull/470) [`ca77894`](https://github.com/open-visual-regression/open-visual-regression/commit/ca77894dff106369a271838066774cd554d75437) Thanks [@tgfischer](https://github.com/tgfischer)! - Images no longer go missing from snapshots captured under load or alongside animations.

- [#476](https://github.com/open-visual-regression/open-visual-regression/pull/476) [`9caa71f`](https://github.com/open-visual-regression/open-visual-regression/commit/9caa71f69f9f64d008ae71f12ee80650c01cc7ce) Thanks [@tgfischer](https://github.com/tgfischer)! - Stories with a canvas, video, iframe, or shadow DOM are retaken until two screenshots match, so animating charts no longer flake. Set `screenshotStability` in `ovr.config.ts` or `parameters.ovr` to change it.

- Updated dependencies [[`8db0612`](https://github.com/open-visual-regression/open-visual-regression/commit/8db0612ae6e6a2cd289a93ea8ec3c2f193f7cb5d), [`4e4e7a3`](https://github.com/open-visual-regression/open-visual-regression/commit/4e4e7a3928396d4d56b6e339dcacd1901f673a7b), [`f297ce1`](https://github.com/open-visual-regression/open-visual-regression/commit/f297ce19aad59bf2b9e90d89bdf844c0bc4be039), [`ca77894`](https://github.com/open-visual-regression/open-visual-regression/commit/ca77894dff106369a271838066774cd554d75437), [`9caa71f`](https://github.com/open-visual-regression/open-visual-regression/commit/9caa71f69f9f64d008ae71f12ee80650c01cc7ce), [`8d8e5be`](https://github.com/open-visual-regression/open-visual-regression/commit/8d8e5beed481201fcaa798d2c476067c2ec72efb)]:
  - @ovr/storybook-compat@0.4.2
  - @ovr/db@0.4.7
  - @ovr/builds@0.2.11
  - @ovr/capture-browser@0.0.6
  - @ovr/queue@0.2.9
  - @ovr/reviews@0.1.26

## 0.3.18

### Patch Changes

- [#454](https://github.com/open-visual-regression/open-visual-regression/pull/454) [`7a73f92`](https://github.com/open-visual-regression/open-visual-regression/commit/7a73f92fcdbd28af33cb9b8b0b96b3bc66f9be70) Thanks [@tgfischer](https://github.com/tgfischer)! - External hosts aren't blocked by default. Set `blockExternalRequests` in `ovr.config.ts` to block them, either all (`true`) or all but some (`{ allow: ["images.example.com"] }`), and override it for one story with `parameters.ovr.blockExternalRequests`. Stories that load images or fonts from another host may change once, since those now load.

- Updated dependencies [[`7a73f92`](https://github.com/open-visual-regression/open-visual-regression/commit/7a73f92fcdbd28af33cb9b8b0b96b3bc66f9be70), [`3ecc66d`](https://github.com/open-visual-regression/open-visual-regression/commit/3ecc66d08cd328b884dfe15560d7ed8ef9f0c2da)]:
  - @ovr/builds@0.2.10
  - @ovr/capture-browser@0.0.5
  - @ovr/db@0.4.6
  - @ovr/queue@0.2.8
  - @ovr/storybook-compat@0.4.1
  - @ovr/reviews@0.1.25

## 0.3.17

### Patch Changes

- [#452](https://github.com/open-visual-regression/open-visual-regression/pull/452) [`6084a1e`](https://github.com/open-visual-regression/open-visual-regression/commit/6084a1e6b626ee8e834ce539acac16693ef708fa) Thanks [@tgfischer](https://github.com/tgfischer)! - Capture browsers that fail to close are now force-killed, so they no longer leak memory in the worker.

- Updated dependencies [[`6084a1e`](https://github.com/open-visual-regression/open-visual-regression/commit/6084a1e6b626ee8e834ce539acac16693ef708fa)]:
  - @ovr/capture-browser@0.0.4

## 0.3.16

### Patch Changes

- [#450](https://github.com/open-visual-regression/open-visual-regression/pull/450) [`1560be5`](https://github.com/open-visual-regression/open-visual-regression/commit/1560be58843ecd23b3c54c148451e8775cd6b26e) Thanks [@tgfischer](https://github.com/tgfischer)! - Keep a build queued until its first snapshot starts capturing, instead of showing it as processing while every snapshot is still queued.

- Updated dependencies [[`1560be5`](https://github.com/open-visual-regression/open-visual-regression/commit/1560be58843ecd23b3c54c148451e8775cd6b26e)]:
  - @ovr/builds@0.2.9
  - @ovr/reviews@0.1.24

## 0.3.15

### Patch Changes

- [#448](https://github.com/open-visual-regression/open-visual-regression/pull/448) [`be8ac27`](https://github.com/open-visual-regression/open-visual-regression/commit/be8ac27a964d19ff424025a39be3dfeca562c24e) Thanks [@tgfischer](https://github.com/tgfischer)! - Captures wait for requests a service worker answers, like delayed msw mocks, instead of screenshotting the loading state.

- [#447](https://github.com/open-visual-regression/open-visual-regression/pull/447) [`77ca17f`](https://github.com/open-visual-regression/open-visual-regression/commit/77ca17f0a6e0436fe323d313e495d0288da5f55d) Thanks [@tgfischer](https://github.com/tgfischer)! - Captures load lazy images and iframes up front, so images below the viewport are no longer missing or half-loaded in full-page screenshots.

- [#446](https://github.com/open-visual-regression/open-visual-regression/pull/446) [`644afd4`](https://github.com/open-visual-regression/open-visual-regression/commit/644afd402a84a41334eae028e4abbcba255a3683) Thanks [@tgfischer](https://github.com/tgfischer)! - Captures wait for the DOM to stop changing and for loaded images to decode, not just for the network to go quiet, so a story that renders in waves is no longer captured halfway.

- Updated dependencies [[`be8ac27`](https://github.com/open-visual-regression/open-visual-regression/commit/be8ac27a964d19ff424025a39be3dfeca562c24e), [`77ca17f`](https://github.com/open-visual-regression/open-visual-regression/commit/77ca17f0a6e0436fe323d313e495d0288da5f55d), [`644afd4`](https://github.com/open-visual-regression/open-visual-regression/commit/644afd402a84a41334eae028e4abbcba255a3683)]:
  - @ovr/capture-browser@0.0.3

## 0.3.14

### Patch Changes

- [#433](https://github.com/open-visual-regression/open-visual-regression/pull/433) [`8ef5283`](https://github.com/open-visual-regression/open-visual-regression/commit/8ef52832e911f0e2dd1774619fe3ea98d75f1442) Thanks [@tgfischer](https://github.com/tgfischer)! - A story that freezes the page no longer holds up the rest of its capture group. It now times out and is marked errored.

- Updated dependencies [[`8bb7448`](https://github.com/open-visual-regression/open-visual-regression/commit/8bb74484257bc01831da1207be516dd01c3ad21c), [`79276f2`](https://github.com/open-visual-regression/open-visual-regression/commit/79276f236ad32d79fab0b5ad9494697490b2d562)]:
  - @ovr/queue@0.2.7
  - @ovr/builds@0.2.8
  - @ovr/db@0.4.5
  - @ovr/reviews@0.1.23

## 0.3.13

### Patch Changes

- [`e688833`](https://github.com/open-visual-regression/open-visual-regression/commit/e688833724d681410ff28162830281f262af43c1) Thanks [@tgfischer](https://github.com/tgfischer)! - Upgrade Playwright to 1.64.1, so the worker runs on Node.js 24.22.1 and captures use Chromium 156.

- Updated dependencies [[`e688833`](https://github.com/open-visual-regression/open-visual-regression/commit/e688833724d681410ff28162830281f262af43c1)]:
  - @ovr/capture-browser@0.0.2

## 0.3.12

### Patch Changes

- [#426](https://github.com/open-visual-regression/open-visual-regression/pull/426) [`c6930b4`](https://github.com/open-visual-regression/open-visual-regression/commit/c6930b404c01abf9b6a25cda64ce6a31c405edbd) Thanks [@tgfischer](https://github.com/tgfischer)! - Small builds no longer wait for every snapshot of a large build queued before them. Set `OVR_CAPTURE_QUEUE_POLICY=fifo` to keep the previous order.

- Updated dependencies [[`c6930b4`](https://github.com/open-visual-regression/open-visual-regression/commit/c6930b404c01abf9b6a25cda64ce6a31c405edbd)]:
  - @ovr/builds@0.2.7
  - @ovr/queue@0.2.6
  - @ovr/reviews@0.1.22

## 0.3.11

### Patch Changes

- Updated dependencies [[`26e384d`](https://github.com/open-visual-regression/open-visual-regression/commit/26e384dce69f59d73896bf27bb95860329bab761)]:
  - @ovr/builds@0.2.6
  - @ovr/db@0.4.4
  - @ovr/queue@0.2.5
  - @ovr/reviews@0.1.21

## 0.3.10

### Patch Changes

- [#416](https://github.com/open-visual-regression/open-visual-regression/pull/416) [`9c09d39`](https://github.com/open-visual-regression/open-visual-regression/commit/9c09d39308a96091a39c9e153b9ab826460d1e2e) Thanks [@tgfischer](https://github.com/tgfischer)! - Fix a memory leak in snapshot diffs that grew worker memory until it ran out, and log the worker's memory use every minute.

- [#415](https://github.com/open-visual-regression/open-visual-regression/pull/415) [`1784c87`](https://github.com/open-visual-regression/open-visual-regression/commit/1784c87b7a55ef8b685122595695f2584b4cf448) Thanks [@tgfischer](https://github.com/tgfischer)! - Pull request builds now show the same flaky snapshots as main-branch builds. `flags[].matchesEarlierVariant` is deprecated and always false.

- [#413](https://github.com/open-visual-regression/open-visual-regression/pull/413) [`a269a15`](https://github.com/open-visual-regression/open-visual-regression/commit/a269a15f46915c5d027387a7f97583d8f0bc45ee) Thanks [@tgfischer](https://github.com/tgfischer)! - Capture and diff workers no longer spend time on builds that have already errored or been canceled. A queued capture group for such a build finishes without downloading the Storybook bundle or launching a browser, snapshots the build reaper already errored are no longer captured, and reaping a build now removes its waiting capture and diff jobs from the queue. Snapshots the reaper errors now get an errored diff, so retrying some of them lets the build settle instead of waiting to be reaped again.

- Updated dependencies [[`1784c87`](https://github.com/open-visual-regression/open-visual-regression/commit/1784c87b7a55ef8b685122595695f2584b4cf448), [`a269a15`](https://github.com/open-visual-regression/open-visual-regression/commit/a269a15f46915c5d027387a7f97583d8f0bc45ee)]:
  - @ovr/db@0.4.3
  - @ovr/builds@0.2.5
  - @ovr/reviews@0.1.20
  - @ovr/queue@0.2.4

## 0.3.9

### Patch Changes

- [#410](https://github.com/open-visual-regression/open-visual-regression/pull/410) [`0f81d00`](https://github.com/open-visual-regression/open-visual-regression/commit/0f81d001e29e18ba8ba1a802022cf4caf81acc6b) Thanks [@tgfischer](https://github.com/tgfischer)! - Launch a fresh browser for each capture group again instead of sharing one browser per worker and parking booted Storybook pages between groups, which let worker memory grow until it ran out. A browser whose page fails to boot is now closed instead of leaked.

## 0.3.8

### Patch Changes

- Updated dependencies []:
  - @ovr/builds@0.2.4
  - @ovr/reviews@0.1.19

## 0.3.7

### Patch Changes

- Updated dependencies [[`6f32f54`](https://github.com/open-visual-regression/open-visual-regression/commit/6f32f54c5d60542e3c25fbdc6f6feb98a26373d9), [`ecf4162`](https://github.com/open-visual-regression/open-visual-regression/commit/ecf41625621ccb55b5953932a21058264af44c08)]:
  - @ovr/db@0.4.2
  - @ovr/builds@0.2.3
  - @ovr/queue@0.2.3
  - @ovr/reviews@0.1.18

## 0.3.6

### Patch Changes

- [#350](https://github.com/open-visual-regression/open-visual-regression/pull/350) [`74426bf`](https://github.com/open-visual-regression/open-visual-regression/commit/74426bf80c8525a7f7ac6673dc33c916f7d5964f) Thanks [@tgfischer](https://github.com/tgfischer)! - Compare screenshots in a background thread so diffing no longer stalls captures, and keep recently read screenshots and baselines on local disk so a diff skips downloading the screenshot the worker just captured and a baseline it has already read. `OVR_IMAGE_CACHE_BYTES` (Helm: `worker.imageCacheBytes`) caps the cache, 512 MB by default.

- [#349](https://github.com/open-visual-regression/open-visual-regression/pull/349) [`30bcf95`](https://github.com/open-visual-regression/open-visual-regression/commit/30bcf956aa99b924ae14da04e576f339561e4519) Thanks [@tgfischer](https://github.com/tgfischer)! - Share one browser per worker across capture groups, and reuse a build's booted Storybook page for its next capture group instead of relaunching the browser and reloading Storybook for every group.

- Updated dependencies [[`0d851dc`](https://github.com/open-visual-regression/open-visual-regression/commit/0d851dc7ef40b62a768fde90552fc8bfec95b58f), [`f9be809`](https://github.com/open-visual-regression/open-visual-regression/commit/f9be809548dc835fcaf9b9b1ac9c8964fe1c50cd)]:
  - @ovr/db@0.4.1
  - @ovr/builds@0.2.2
  - @ovr/queue@0.2.2
  - @ovr/reviews@0.1.17

## 0.3.5

### Patch Changes

- [#341](https://github.com/open-visual-regression/open-visual-regression/pull/341) [`089a8d1`](https://github.com/open-visual-regression/open-visual-regression/commit/089a8d1834ae41b0768951360f03dd42e4f35307) Thanks [@tgfischer](https://github.com/tgfischer)! - Internal refactor with no change in behavior.

- [#342](https://github.com/open-visual-regression/open-visual-regression/pull/342) [`eed3c48`](https://github.com/open-visual-regression/open-visual-regression/commit/eed3c48eb73163d0037ff240d32dddc579e6d3bf) Thanks [@tgfischer](https://github.com/tgfischer)! - Add `ovr capture storybook` to capture stories locally and check their screenshots are stable.

- [#310](https://github.com/open-visual-regression/open-visual-regression/pull/310) [`240560a`](https://github.com/open-visual-regression/open-visual-regression/commit/240560ab38f14b922fccaad87618cc8d410fb8b8) Thanks [@tgfischer](https://github.com/tgfischer)! - Skip comparing screenshots that are identical to their baseline.

- Updated dependencies [[`23e1da3`](https://github.com/open-visual-regression/open-visual-regression/commit/23e1da30b5606550e9d978e4ed9483907e94c870), [`fccbfcc`](https://github.com/open-visual-regression/open-visual-regression/commit/fccbfcc46567472de7a49078064e1a3bdb8cbb63), [`54c5823`](https://github.com/open-visual-regression/open-visual-regression/commit/54c5823f5c585f0b144ecaf0c60a59d056a7ad66), [`7a5880b`](https://github.com/open-visual-regression/open-visual-regression/commit/7a5880b45693cb7646e6012d4d3573a7041dc726), [`dd78378`](https://github.com/open-visual-regression/open-visual-regression/commit/dd78378a08d5225a897ba1c8124bc0f8252f913b)]:
  - @ovr/storybook-compat@0.4.0
  - @ovr/db@0.4.0
  - @ovr/capture-browser@0.0.1
  - @ovr/builds@0.2.1
  - @ovr/reviews@0.1.16
  - @ovr/queue@0.2.1

## 0.3.4

### Patch Changes

- Updated dependencies [[`1a46b57`](https://github.com/open-visual-regression/open-visual-regression/commit/1a46b5760e151026056a0f7b5162b8991e97806c)]:
  - @ovr/builds@0.2.0
  - @ovr/db@0.3.0
  - @ovr/queue@0.2.0
  - @ovr/reviews@0.1.15

## 0.3.3

### Patch Changes

- [#302](https://github.com/open-visual-regression/open-visual-regression/pull/302) [`839acca`](https://github.com/open-visual-regression/open-visual-regression/commit/839accaa17ba3e735f64cc62fdad9665a1e5d48c) Thanks [@tgfischer](https://github.com/tgfischer)! - Read flaky detection settings (on or off, schedule, and how many recent builds to consider) from the database instead of the `OVR_FLAKY_DETECTION_*` environment variables, which are removed along with `worker.flakyDetection` in the Helm chart. Remove `worker.flakyDetection` from your Helm values before upgrading; the chart's schema now rejects it.

- Updated dependencies [[`f059de4`](https://github.com/open-visual-regression/open-visual-regression/commit/f059de4dd22306ed975024b2680bd1d25d6fcfaa), [`c1f0578`](https://github.com/open-visual-regression/open-visual-regression/commit/c1f0578966bd70195900367943cc9db9511b2789), [`990c406`](https://github.com/open-visual-regression/open-visual-regression/commit/990c406d9b44c6c258fcc84b05d97497381306fe), [`839acca`](https://github.com/open-visual-regression/open-visual-regression/commit/839accaa17ba3e735f64cc62fdad9665a1e5d48c), [`43e1f76`](https://github.com/open-visual-regression/open-visual-regression/commit/43e1f763904fd2d3b7f807205faad089a8db9db9)]:
  - @ovr/builds@0.1.14
  - @ovr/queue@0.1.11
  - @ovr/db@0.2.8
  - @ovr/reviews@0.1.14

## 0.3.2

### Patch Changes

- [#284](https://github.com/open-visual-regression/open-visual-regression/pull/284) [`9ac8639`](https://github.com/open-visual-regression/open-visual-regression/commit/9ac86398ff6768ddbe4851e44f3607ab0649d6f5) Thanks [@tgfischer](https://github.com/tgfischer)! - Tidy up screenshot comparison with no change in behaviour.

- [#290](https://github.com/open-visual-regression/open-visual-regression/pull/290) [`925dfb7`](https://github.com/open-visual-regression/open-visual-regression/commit/925dfb762442ab2fc021edf33bfdd087a2246785) Thanks [@tgfischer](https://github.com/tgfischer)! - Mark a feature-branch snapshot as flaky when its change matches a look the story already had on main.

- [#283](https://github.com/open-visual-regression/open-visual-regression/pull/283) [`4c3d8c6`](https://github.com/open-visual-regression/open-visual-regression/commit/4c3d8c6b7143869b1f8d7ece13feaa1acae558ad) Thanks [@tgfischer](https://github.com/tgfischer)! - Record a fingerprint of each captured screenshot.

- [#285](https://github.com/open-visual-regression/open-visual-regression/pull/285) [`65c8f48`](https://github.com/open-visual-regression/open-visual-regression/commit/65c8f4824fe4cf4642fd3ad8b261d30ded2a6a68) Thanks [@tgfischer](https://github.com/tgfischer)! - Keep track of the distinct looks each story has had on the main branch.

- Updated dependencies [[`925dfb7`](https://github.com/open-visual-regression/open-visual-regression/commit/925dfb762442ab2fc021edf33bfdd087a2246785), [`2188523`](https://github.com/open-visual-regression/open-visual-regression/commit/21885235b03d37d3bb2c8cca94cecf7d570cbd91), [`1651aaf`](https://github.com/open-visual-regression/open-visual-regression/commit/1651aaf99b25db20472c486080bbc87b0b13588e), [`f5744e5`](https://github.com/open-visual-regression/open-visual-regression/commit/f5744e59bd6663553adf517b4efc5ee985ad32bb), [`85ebeca`](https://github.com/open-visual-regression/open-visual-regression/commit/85ebeca9697afe1ce475cb4b25d8012efa70409c), [`4c3d8c6`](https://github.com/open-visual-regression/open-visual-regression/commit/4c3d8c6b7143869b1f8d7ece13feaa1acae558ad), [`65c8f48`](https://github.com/open-visual-regression/open-visual-regression/commit/65c8f4824fe4cf4642fd3ad8b261d30ded2a6a68)]:
  - @ovr/db@0.2.7
  - @ovr/queue@0.1.10
  - @ovr/builds@0.1.13
  - @ovr/reviews@0.1.13

## 0.3.1

### Patch Changes

- Updated dependencies [[`e78e057`](https://github.com/open-visual-regression/open-visual-regression/commit/e78e057c045bdbbff81939d6508a558823579c9a)]:
  - @ovr/builds@0.1.12
  - @ovr/reviews@0.1.12

## 0.3.0

### Minor Changes

- [#266](https://github.com/open-visual-regression/open-visual-regression/pull/266) [`562186d`](https://github.com/open-visual-regression/open-visual-regression/commit/562186d5828bac42e2f0068b4f3750beb016f0a5) Thanks [@tgfischer](https://github.com/tgfischer)! - Add a `waitForTimeout` option to wait a fixed number of milliseconds before a story's screenshot is taken, for stories whose data or images take a while to load. Set it for every story in `ovr.config.ts`, or for one story with `parameters.ovr.waitForTimeout`. Defaults to `0`, at most `30000`.

## 0.2.7

### Patch Changes

- [#260](https://github.com/open-visual-regression/open-visual-regression/pull/260) [`bcb52a1`](https://github.com/open-visual-regression/open-visual-regression/commit/bcb52a12e3304e9ed250c5b1926bef9014526d7b) Thanks [@tgfischer](https://github.com/tgfischer)! - Fix a superseded build occasionally continuing to capture snapshots after being canceled, which could slow down or destabilize the build that superseded it.

- Updated dependencies [[`01010bd`](https://github.com/open-visual-regression/open-visual-regression/commit/01010bdea54b07eda9bb4b2b131abd1055ee82a1), [`4ecd06f`](https://github.com/open-visual-regression/open-visual-regression/commit/4ecd06f3927efe6b17865e6d877e7f5692164238)]:
  - @ovr/builds@0.1.11
  - @ovr/queue@0.1.9
  - @ovr/db@0.2.6
  - @ovr/reviews@0.1.11

## 0.2.6

### Patch Changes

- Updated dependencies [[`73f7fda`](https://github.com/open-visual-regression/open-visual-regression/commit/73f7fda61041627356c9ad7a183efb4007f47ac0), [`4177ca9`](https://github.com/open-visual-regression/open-visual-regression/commit/4177ca9e0503839b9c40b34041ef9e981076edf4)]:
  - @ovr/builds@0.1.10
  - @ovr/db@0.2.5
  - @ovr/reviews@0.1.10
  - @ovr/queue@0.1.8

## 0.2.5

### Patch Changes

- [#241](https://github.com/open-visual-regression/open-visual-regression/pull/241) [`16d2294`](https://github.com/open-visual-regression/open-visual-regression/commit/16d22944b317faf70e5b54f256231c4f73816aee) Thanks [@tgfischer](https://github.com/tgfischer)! - Let an upload skip targets its changes can't affect. Skipped targets keep their baselines.

- Updated dependencies [[`90758fc`](https://github.com/open-visual-regression/open-visual-regression/commit/90758fcee978338d94b2f5340f7d87b0b3c42159), [`aff53e1`](https://github.com/open-visual-regression/open-visual-regression/commit/aff53e1caa0235dd8c7283d0f8c6eef7cc2352a3), [`16d2294`](https://github.com/open-visual-regression/open-visual-regression/commit/16d22944b317faf70e5b54f256231c4f73816aee)]:
  - @ovr/storybook-compat@0.3.0
  - @ovr/builds@0.1.9
  - @ovr/db@0.2.4
  - @ovr/queue@0.1.7
  - @ovr/reviews@0.1.9

## 0.2.4

### Patch Changes

- [#238](https://github.com/open-visual-regression/open-visual-regression/pull/238) [`f57ceab`](https://github.com/open-visual-regression/open-visual-regression/commit/f57ceabfe6d4d9b1b8007b7c71b69721cb62c59d) Thanks [@tgfischer](https://github.com/tgfischer)! - Serve captured Storybooks from `localhost` instead of `127.0.0.1`, fixing invalid API subdomain URLs some stories derive from the page host.

- Updated dependencies [[`9edbf39`](https://github.com/open-visual-regression/open-visual-regression/commit/9edbf39d9dc6b56d1529668611c54d557067bbe8)]:
  - @ovr/db@0.2.3
  - @ovr/builds@0.1.8
  - @ovr/queue@0.1.6
  - @ovr/reviews@0.1.8

## 0.2.3

### Patch Changes

- Updated dependencies [[`7237920`](https://github.com/open-visual-regression/open-visual-regression/commit/72379203107e43351fbcc25628fccd0d1295bde7)]:
  - @ovr/queue@0.1.5
  - @ovr/builds@0.1.7
  - @ovr/reviews@0.1.7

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

- Updated dependencies [[`2273afc`](https://github.com/open-visual-regression/open-visual-regression/commit/2273afc3e92f607a538bb5ca7c7f931495b476d1), [`9ba80f1`](https://github.com/open-visual-regression/open-visual-regression/commit/9ba80f10bf007bd5741f58ca1c5282f88b4e92b6), [`2273afc`](https://github.com/open-visual-regression/open-visual-regression/commit/2273afc3e92f607a538bb5ca7c7f931495b476d1)]:
  - @ovr/queue@0.1.4
  - @ovr/builds@0.1.6
  - @ovr/db@0.2.2
  - @ovr/reviews@0.1.6

## 0.2.1

### Patch Changes

- [#192](https://github.com/open-visual-regression/open-visual-regression/pull/192) [`9313ec5`](https://github.com/open-visual-regression/open-visual-regression/commit/9313ec5922380c62f09d53116de8c0cc25ae816b) Thanks [@tgfischer](https://github.com/tgfischer)! - Wait for a story's images and network requests before screenshotting it.

  Capture gated the screenshot on Storybook's `storyFinished` event, which fires
  once the component has rendered — it says nothing about whether an `<img>` has
  loaded or a `fetch` in an effect has resolved. Stories that load images or call
  an API were screenshotted mid-flight, so the same story could come out with its
  content one run and a skeleton the next.

  Capture now adds a settle phase between the render and the screenshot: it waits
  for the page's in-flight requests to go quiet, for webfonts to be ready, and for
  the resulting paint to land. The phase is bounded, so a story that never goes
  quiet is still captured rather than failed, and its time shows up alongside the
  existing render and screenshot timings.

- [#193](https://github.com/open-visual-regression/open-visual-regression/pull/193) [`de97317`](https://github.com/open-visual-regression/open-visual-regression/commit/de97317558e17710728384dfe93a5f65ba4b57c2) Thanks [@tgfischer](https://github.com/tgfischer)! - Re-render a story Storybook reports as unchanged.

  A story captured at more than one viewport is asked for twice on the same page.
  The second request made Storybook emit `storyUnchanged`, which capture treated
  as a successful render — so the screenshot was taken with no re-render, no play
  function, and no settling time after the viewport resize. Responsive images and
  anything the resize kicked off were caught mid-flight, which is why a story
  could look right at one viewport and unloaded at another.

  Capture now forces a remount when Storybook reports the story unchanged, so
  every snapshot waits on a real render and its play function regardless of what
  the page was showing before.

- Updated dependencies [[`270db0e`](https://github.com/open-visual-regression/open-visual-regression/commit/270db0e0d44f4b62716df326198c6366b71ee3b3)]:
  - @ovr/db@0.2.1
  - @ovr/builds@0.1.5
  - @ovr/queue@0.1.3
  - @ovr/reviews@0.1.5

## 0.2.0

### Minor Changes

- [#189](https://github.com/open-visual-regression/open-visual-regression/pull/189) [`bf346a2`](https://github.com/open-visual-regression/open-visual-regression/commit/bf346a26490a2b02589f94ce714dd8ac54cebf94) Thanks [@tgfischer](https://github.com/tgfischer)! - Show a skipped story on the build as `skipped`.

  A story with `parameters.ovr.skip` produced no snapshot at all, so it vanished
  from the build with nothing to say it had ever been there. It now gets one
  snapshot per story, in a new `skipped` status: nothing is captured, diffed, or
  queued for review, but the story is visible on the build, in the status filter,
  and in the build's snapshot counts.

  The diff-completion check ignores skipped snapshots, so they neither hold a
  build open nor get swept up when one is canceled or reaped.

### Patch Changes

- [#189](https://github.com/open-visual-regression/open-visual-regression/pull/189) [`bf346a2`](https://github.com/open-visual-regression/open-visual-regression/commit/bf346a26490a2b02589f94ce714dd8ac54cebf94) Thanks [@tgfischer](https://github.com/tgfischer)! - Finalize a build when every story is skipped.

  A build whose stories all set `parameters.ovr.skip` has nothing to capture, and
  so no diffs to finalize it. It stayed in `processing` until the reaper timed it
  out; it now resolves as unchanged.

  A story that fails to load now reports that, rather than "Could not read
  viewport overrides".

- Updated dependencies [[`4d82876`](https://github.com/open-visual-regression/open-visual-regression/commit/4d828762aa9e5a8e49345d58f2276d18f3467127), [`bf346a2`](https://github.com/open-visual-regression/open-visual-regression/commit/bf346a26490a2b02589f94ce714dd8ac54cebf94), [`bf346a2`](https://github.com/open-visual-regression/open-visual-regression/commit/bf346a26490a2b02589f94ce714dd8ac54cebf94)]:
  - @ovr/db@0.2.0
  - @ovr/storybook-compat@0.2.0
  - @ovr/reviews@0.1.4
  - @ovr/builds@0.1.4
  - @ovr/queue@0.1.2

## 0.1.3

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
  - @ovr/queue@0.1.1
  - @ovr/reviews@0.1.3

## 0.1.2

### Patch Changes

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

## 0.1.1

### Patch Changes

- Updated dependencies []:
  - @ovr/reviews@0.1.1
