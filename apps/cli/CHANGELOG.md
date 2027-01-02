# @open-visual-regression/cli

## 0.24.2

### Patch Changes

- [#923](https://github.com/open-visual-regression/open-visual-regression/pull/923) [`04ffe77`](https://github.com/open-visual-regression/open-visual-regression/commit/04ffe777ae5aa9df4306dab71c6dfcb42cef07e9) Thanks [@tgfischer](https://github.com/tgfischer)! - Snapshots that looked different when they were retried are flagged `flaky`.

## 0.24.1

### Patch Changes

- [#901](https://github.com/open-visual-regression/open-visual-regression/pull/901) [`4b3870f`](https://github.com/open-visual-regression/open-visual-regression/commit/4b3870f0f36eb14244f1632522d7be2add395806) Thanks [@tgfischer](https://github.com/tgfischer)! - Screenshots wait for images that only start loading once an animation ends, so those images are no longer missing from some builds.

- [#871](https://github.com/open-visual-regression/open-visual-regression/pull/871) [`17f14b8`](https://github.com/open-visual-regression/open-visual-regression/commit/17f14b835c75d89a833edfe5f5ab5995559c5ef1) Thanks [@renovate](https://github.com/apps/renovate)! - Bundled dependencies are updated to their latest minor and patch releases.

- [#904](https://github.com/open-visual-regression/open-visual-regression/pull/904) [`978b1b2`](https://github.com/open-visual-regression/open-visual-regression/commit/978b1b2f99c7ffcd4bc2c1652a2c16a0802b5ad2) Thanks [@tgfischer](https://github.com/tgfischer)! - Large background images are no longer blank in some WebKit screenshots. With `ovr capture storybook`, that needs Playwright 1.66.1 or later. Snapshots approved with a blank image change once.

## 0.24.0

### Minor Changes

- [#887](https://github.com/open-visual-regression/open-visual-regression/pull/887) [`0e43965`](https://github.com/open-visual-regression/open-visual-regression/commit/0e43965b9025f04c396fc1ba1409e2e3562c5ea0) Thanks [@tgfischer](https://github.com/tgfischer)! - `--only-affected` with `--base-branch` only takes the snapshots a stacked pull request's own changes can affect, and reuses the rest from its parent build.

- [#884](https://github.com/open-visual-regression/open-visual-regression/pull/884) [`b731b14`](https://github.com/open-visual-regression/open-visual-regression/commit/b731b14167146d5bbe24bfb52f5abecea2310b6f) Thanks [@tgfischer](https://github.com/tgfischer)! - Compare a stacked pull request with its parent build, the build of the pull request below it, by passing `--base-branch`. Each pull request then only shows its own changes.

- [#885](https://github.com/open-visual-regression/open-visual-regression/pull/885) [`7eca1ad`](https://github.com/open-visual-regression/open-visual-regression/commit/7eca1adfe6139331820866976a2751250c022796) Thanks [@tgfischer](https://github.com/tgfischer)! - A stacked build waits for its parent build before it's compared, so you can push a whole stack at once.

### Patch Changes

- [#886](https://github.com/open-visual-regression/open-visual-regression/pull/886) [`2a78fd7`](https://github.com/open-visual-regression/open-visual-regression/commit/2a78fd777332fa5a5c62a11c7af42bb2b9badd21) Thanks [@tgfischer](https://github.com/tgfischer)! - A stacked build waits up to 5 minutes for its parent build to be uploaded. Set `OVR_PARENT_BUILD_WAIT_MINUTES` to change that.

## 0.23.0

### Minor Changes

- [#847](https://github.com/open-visual-regression/open-visual-regression/pull/847) [`fe9d5a6`](https://github.com/open-visual-regression/open-visual-regression/commit/fe9d5a680e97e854dad6b81177e62d6b3663bfd9) Thanks [@tgfischer](https://github.com/tgfischer)! - **view code** on the snapshot page opens the snapshot's code on GitHub. It shows for builds uploaded with this CLI version or newer, in projects with a git integration.

### Patch Changes

- [#854](https://github.com/open-visual-regression/open-visual-regression/pull/854) [`d27050b`](https://github.com/open-visual-regression/open-visual-regression/commit/d27050b003b1f78fb25a58323c79b564cb69f5bf) Thanks [@tgfischer](https://github.com/tgfischer)! - `ovr upload storybook` no longer fails when sending the Storybook takes more than 10 seconds, as it could for a large Storybook or on a slow connection.

## 0.22.1

### Patch Changes

- [#844](https://github.com/open-visual-regression/open-visual-regression/pull/844) [`cfbfe03`](https://github.com/open-visual-regression/open-visual-regression/commit/cfbfe0308aa45bbc1435bf7092febd400ba530a3) Thanks [@tgfischer](https://github.com/tgfischer)! - `--only-affected` no longer skips changed snapshots on the project's main branch. Builds there take every snapshot, so your baselines stay up to date.

## 0.22.0

### Minor Changes

- [#795](https://github.com/open-visual-regression/open-visual-regression/pull/795) [`65c14d7`](https://github.com/open-visual-regression/open-visual-regression/commit/65c14d72bccf0aad6cc5706443d9675499f83226) Thanks [@tgfischer](https://github.com/tgfischer)! - Diffs catch color changes they used to miss, like white turning pale yellow or a green getting darker. Some snapshots that passed before may now need review.

### Patch Changes

- [#788](https://github.com/open-visual-regression/open-visual-regression/pull/788) [`1d2f871`](https://github.com/open-visual-regression/open-visual-regression/commit/1d2f871291e6b3a410965bb54e29f4338e5def36) Thanks [@tgfischer](https://github.com/tgfischer)! - The CLI and Docker images ship current dependency releases, including Next.js 16.5.3, React 19.3 and Better Auth 1.7.31.

- [#794](https://github.com/open-visual-regression/open-visual-regression/pull/794) [`1874c6c`](https://github.com/open-visual-regression/open-visual-regression/commit/1874c6c851971e1ae34dad7a982747a1d5029491) Thanks [@tgfischer](https://github.com/tgfischer)! - Captures run on Playwright 1.66 and its newer Chromium. Some snapshots may change once where the new browser draws them differently.

- [#786](https://github.com/open-visual-regression/open-visual-regression/pull/786) [`c4f03a6`](https://github.com/open-visual-regression/open-visual-regression/commit/c4f03a60b9947d2946e104a3182c5a8029be749a) Thanks [@tgfischer](https://github.com/tgfischer)! - Storybook uploads are extracted with `tar` 8, which stops a crafted archive from writing links outside its folder or exhausting the worker's memory.

## 0.21.0

### Minor Changes

- [#766](https://github.com/open-visual-regression/open-visual-regression/pull/766) [`07870f6`](https://github.com/open-visual-regression/open-visual-regression/commit/07870f666ef6f72d00ef1826bddc152d3ca3e078) Thanks [@tgfischer](https://github.com/tgfischer)! - `ovr.config` groups diff settings under `diff`: `diff.threshold` replaces the deprecated `diffThreshold`, which still works with a warning, and `diff.highlight` replaces the organization's diff highlight for a build.

- [#765](https://github.com/open-visual-regression/open-visual-regression/pull/765) [`7d72993`](https://github.com/open-visual-regression/open-visual-regression/commit/7d72993f0961959160f15a742ec8d0d4bc4c554b) Thanks [@tgfischer](https://github.com/tgfischer)! - Stories can set `parameters.ovr.diff.highlight` to `"exact"` or `"smart"` to replace the organization's diff highlight. `parameters.ovr.diff.threshold` replaces the deprecated `diffThreshold`, which still works.

## 0.20.0

### Minor Changes

- [#734](https://github.com/open-visual-regression/open-visual-regression/pull/734) [`2f7dce8`](https://github.com/open-visual-regression/open-visual-regression/commit/2f7dce800370e01bca8da8beef143fae4e28ea44) Thanks [@tgfischer](https://github.com/tgfischer)! - Snapshots with no baseline to compare against are flagged `new`, so you can filter a build's snapshots to them in the app or with `ovr snapshots list --flag new`.

- [#732](https://github.com/open-visual-regression/open-visual-regression/pull/732) [`e44e868`](https://github.com/open-visual-regression/open-visual-regression/commit/e44e868d69904e015ca74696028d9a6b9b11f1c8) Thanks [@tgfischer](https://github.com/tgfischer)! - Set `reducedMotion: true` in `ovr.config` or a story's `parameters.ovr` to capture with `prefers-reduced-motion: reduce`, so components that honor it no longer differ between captures because of their animations.

### Patch Changes

- [#737](https://github.com/open-visual-regression/open-visual-regression/pull/737) [`984f963`](https://github.com/open-visual-regression/open-visual-regression/commit/984f9631a7c7616fb4fb164546efb9adb94c5cf8) Thanks [@tgfischer](https://github.com/tgfischer)! - `ovr snapshots get` shows a flag it doesn't recognize by its name instead of as `flaky:`.

## 0.19.2

### Patch Changes

- [#726](https://github.com/open-visual-regression/open-visual-regression/pull/726) [`8f65a15`](https://github.com/open-visual-regression/open-visual-regression/commit/8f65a1514268392d86453a7e996a2e4fb803b455) Thanks [@tgfischer](https://github.com/tgfischer)! - In Chromium, a snapshot no longer waits 5 seconds or warns that an image request never finished when the browser replaced that request with another for the same image.

## 0.19.1

### Patch Changes

- [#721](https://github.com/open-visual-regression/open-visual-regression/pull/721) [`ba9518f`](https://github.com/open-visual-regression/open-visual-regression/commit/ba9518f1f615e2b61be323d074ff5bbf00c2fe9b) Thanks [@tgfischer](https://github.com/tgfischer)! - Snapshots on iPhone and iPad no longer appear shrunk after moving to the next or previous snapshot. The snapshot API also returns each image's pixel `imageWidth` and `imageHeight`.

## 0.19.0

### Minor Changes

- [#711](https://github.com/open-visual-regression/open-visual-regression/pull/711) [`c36ae3c`](https://github.com/open-visual-regression/open-visual-regression/commit/c36ae3c5a448c11b0c30ae287296b8052dbce351) Thanks [@tgfischer](https://github.com/tgfischer)! - Set `deviceScaleFactor` in `ovr.config.ts` (1 to 3) for sharper snapshots, shown at the same size in the snapshot viewer. Changing it changes every snapshot once.

- [#702](https://github.com/open-visual-regression/open-visual-regression/pull/702) [`93e9cde`](https://github.com/open-visual-regression/open-visual-regression/commit/93e9cdef9a041c266e67d9ff5cd52439e2cb4c62) Thanks [@tgfischer](https://github.com/tgfischer)! - `--only-affected` counts only your branch's own changes, so commits merged to the main branch since its last build no longer capture extra stories. Those commits can still show up as diffs until the main branch builds again.

- [#704](https://github.com/open-visual-regression/open-visual-regression/pull/704) [`2e1a059`](https://github.com/open-visual-regression/open-visual-regression/commit/2e1a059607b72092793500c06e367b57a32cd9d1) Thanks [@tgfischer](https://github.com/tgfischer)! - `--only-affected` no longer captures every story when a `tsconfig` change only adds or edits path aliases the Storybook doesn't use, such as an alias for a new package.

- [#703](https://github.com/open-visual-regression/open-visual-regression/pull/703) [`8e9b5bc`](https://github.com/open-visual-regression/open-visual-regression/commit/8e9b5bc0dceefe3fe96cabe76aeb6168d5edda6e) Thanks [@tgfischer](https://github.com/tgfischer)! - `--only-affected` ignores edits that only change types, comments or formatting, so a type change in a shared module no longer captures every story that uses it.

- [#705](https://github.com/open-visual-regression/open-visual-regression/pull/705) [`5832fc0`](https://github.com/open-visual-regression/open-visual-regression/commit/5832fc07ec1f3872f60bc0e887562020ec77f234) Thanks [@tgfischer](https://github.com/tgfischer)! - `--only-affected` no longer captures every story when a change reaches a story file that has no stories in the build, for example one using `excludeStories`.

- [#701](https://github.com/open-visual-regression/open-visual-regression/pull/701) [`4afef03`](https://github.com/open-visual-regression/open-visual-regression/commit/4afef03d8e89a081fd44f79ab6d7ce0b276abf16) Thanks [@tgfischer](https://github.com/tgfischer)! - `--only-affected` no longer captures every story when a file no story imports changes, like a `package.json` script. Set `onlyAffected.staticDirs` if OVR can't read your Storybook's static folders.

## 0.18.0

### Minor Changes

- [#655](https://github.com/open-visual-regression/open-visual-regression/pull/655) [`f603814`](https://github.com/open-visual-regression/open-visual-regression/commit/f60381443210b09c406f9a1a8e9ad0f38a2f337f) Thanks [@tgfischer](https://github.com/tgfischer)! - Projects can report to one combined status check per commit, instead of posting their own. Add `ovr commits finalize --commit <sha>` after CI's uploads first, then switch on **combined status check** in each project's settings and require the new `Open Visual Regression` check in branch protection.

  A build with no changes and one with changes within its threshold now both post "no visible changes".

## 0.17.1

### Patch Changes

- [#605](https://github.com/open-visual-regression/open-visual-regression/pull/605) [`9dbf4c8`](https://github.com/open-visual-regression/open-visual-regression/commit/9dbf4c8712b36b15d2f6f3a20161c5c78473a8a4) Thanks [@tgfischer](https://github.com/tgfischer)! - Reloading Storybook during a capture reuses the bundle the browser already loaded, so `ovr capture storybook --repeat` and browser relaunches no longer download and parse the whole bundle again.

## 0.17.0

### Minor Changes

- [#660](https://github.com/open-visual-regression/open-visual-regression/pull/660) [`7bc652a`](https://github.com/open-visual-regression/open-visual-regression/commit/7bc652af199ed74df76b7ce97a7a85f5edf3ac45) Thanks [@tgfischer](https://github.com/tgfischer)! - `upload storybook` takes `--project`, or `project` in `ovr.config`, to name the project an organization API key uploads to.

- [#664](https://github.com/open-visual-regression/open-visual-regression/pull/664) [`138e3e6`](https://github.com/open-visual-regression/open-visual-regression/commit/138e3e63294ba3ae9b2138bc340ac3690bd5bede) Thanks [@tgfischer](https://github.com/tgfischer)! - **Breaking:** CI jobs can no longer upload with their OIDC token, and `OVR_TRUSTED_ISSUERS` (Helm: `auth.trustedIssuers`) is removed. Upload with an organization API key instead.

- [#667](https://github.com/open-visual-regression/open-visual-regression/pull/667) [`a49da6c`](https://github.com/open-visual-regression/open-visual-regression/commit/a49da6c29319a616ac92b00f6118f33bbea9882b) Thanks [@tgfischer](https://github.com/tgfischer)! - **Breaking:** `ovr upload storybook` requires `--name`, so every build has a title. Pass the commit message, as in `--name "$(git log -1 --pretty=%s)"`.

## 0.16.0

### Minor Changes

- [#633](https://github.com/open-visual-regression/open-visual-regression/pull/633) [`eb05f42`](https://github.com/open-visual-regression/open-visual-regression/commit/eb05f422834ad8df0c7c3338bd51ef8279c06a71) Thanks [@tgfischer](https://github.com/tgfischer)! - CI jobs can upload without an API key: set `OVR_TRUSTED_ISSUERS` (Helm: `auth.trustedIssuers`), give GitHub Actions jobs `id-token: write`, and set `project` in `ovr.config`. See [Trusted issuers](https://docs.openvisualregression.com/self-hosting/trusted-issuers).

## 0.15.1

### Patch Changes

- [#622](https://github.com/open-visual-regression/open-visual-regression/pull/622) [`1bed378`](https://github.com/open-visual-regression/open-visual-regression/commit/1bed378e5c5a7a7e29e103f846aeb81b12dd47cd) Thanks [@tgfischer](https://github.com/tgfischer)! - `ovr diffs get --download` also saves `baseline-diff.png`, the baseline's diff overlay.

## 0.15.0

### Minor Changes

- [#581](https://github.com/open-visual-regression/open-visual-regression/pull/581) [`80bab2d`](https://github.com/open-visual-regression/open-visual-regression/commit/80bab2d587d816b11e9d15c080c1ffc815cf5c78) Thanks [@tgfischer](https://github.com/tgfischer)! - `ovr upload storybook` takes `--pull-request <number>`, and `ovr builds detail` shows the build's pull request.

## 0.14.0

### Minor Changes

- [#537](https://github.com/open-visual-regression/open-visual-regression/pull/537) [`6bcb001`](https://github.com/open-visual-regression/open-visual-regression/commit/6bcb00149fa1cbb7582b661477259db27a9f9de5) Thanks [@tgfischer](https://github.com/tgfischer)! - Adds `ovr builds cancel` and `ovr builds rebuild`. `rebuild --wait` waits for the new build like `ovr upload storybook --wait`. Both need an access token that can cancel and rebuild builds.

- [#539](https://github.com/open-visual-regression/open-visual-regression/pull/539) [`05849eb`](https://github.com/open-visual-regression/open-visual-regression/commit/05849ebc3c2426c5a9c3a8d81f4cb9f24bbf4a26) Thanks [@tgfischer](https://github.com/tgfischer)! - Adds `ovr builds approve`, `ovr builds reject`, `ovr diffs approve` and `ovr diffs reject`. They need an access token that can approve and reject snapshots.

- [#538](https://github.com/open-visual-regression/open-visual-regression/pull/538) [`e525322`](https://github.com/open-visual-regression/open-visual-regression/commit/e525322939aa0f0234efb2d3519a9cd428939f75) Thanks [@tgfischer](https://github.com/tgfischer)! - Adds `ovr snapshots rebuild` to capture some of a build's snapshots again, chosen by ID or with the `ovr snapshots list` filters, such as `--status error`.

## 0.13.1

### Patch Changes

- [#518](https://github.com/open-visual-regression/open-visual-regression/pull/518) [`a5de392`](https://github.com/open-visual-regression/open-visual-regression/commit/a5de392712d79a710a8cb0620ee083e9fa4705f4) Thanks [@tgfischer](https://github.com/tgfischer)! - Skipped snapshots show the baseline they keep in snapshot grids instead of "no preview". Upgrading adds a column and index to snapshots; snapshots skipped earlier are unchanged.

## 0.13.0

### Minor Changes

- [#506](https://github.com/open-visual-regression/open-visual-regression/pull/506) [`b878f4b`](https://github.com/open-visual-regression/open-visual-regression/commit/b878f4b37b5b0d6b0a0a6f00aca707d18293ffb2) Thanks [@tgfischer](https://github.com/tgfischer)! - Capture stops waiting for a request after 5 seconds instead of 15. Set `OVR_CAPTURE_REQUEST_TIMEOUT_MS=15000` on the worker to keep the previous limit.

### Patch Changes

- [#504](https://github.com/open-visual-regression/open-visual-regression/pull/504) [`8bec07e`](https://github.com/open-visual-regression/open-visual-regression/commit/8bec07ed623a5324f219f867a469cdf4f8298668) Thanks [@tgfischer](https://github.com/tgfischer)! - Stories that show the same image from a host that never finishes responding no longer each wait out the full settle time. Once capture gives up on the image, later stories skip it.

## 0.12.0

### Minor Changes

- [#493](https://github.com/open-visual-regression/open-visual-regression/pull/493) [`dfd4571`](https://github.com/open-visual-regression/open-visual-regression/commit/dfd457143f8fddcfbdfc981d8c0e244fe7f3a358) Thanks [@tgfischer](https://github.com/tgfischer)! - Branch builds are compared against main at their merge base, so changes main made after the branch was cut no longer show up as the branch's own. This needs the full git history (`fetch-depth: 0`).

## 0.11.1

### Patch Changes

- [#482](https://github.com/open-visual-regression/open-visual-regression/pull/482) [`e9fd02b`](https://github.com/open-visual-regression/open-visual-regression/commit/e9fd02becdd0be9352c2f69ec6a64fb75cec9c76) Thanks [@tgfischer](https://github.com/tgfischer)! - `--only-affected` now reads `yarn.lock` files written by Yarn 4.14 and later, instead of capturing every story when they change.

## 0.11.0

### Minor Changes

- [#476](https://github.com/open-visual-regression/open-visual-regression/pull/476) [`9caa71f`](https://github.com/open-visual-regression/open-visual-regression/commit/9caa71f69f9f64d008ae71f12ee80650c01cc7ce) Thanks [@tgfischer](https://github.com/tgfischer)! - Stories with a canvas, video, iframe, or shadow DOM are retaken until two screenshots match, so animating charts no longer flake. Set `screenshotStability` in `ovr.config.ts` or `parameters.ovr` to change it.

### Patch Changes

- [#466](https://github.com/open-visual-regression/open-visual-regression/pull/466) [`8db0612`](https://github.com/open-visual-regression/open-visual-regression/commit/8db0612ae6e6a2cd289a93ea8ec3c2f193f7cb5d) Thanks [@tgfischer](https://github.com/tgfischer)! - `--only-affected` no longer captures every story in some Rspack and Webpack Storybooks for changes that only affect a few stories.

- [#467](https://github.com/open-visual-regression/open-visual-regression/pull/467) [`3e4e7fe`](https://github.com/open-visual-regression/open-visual-regression/commit/3e4e7fe7f312cda04923081235de0018ad673555) Thanks [@tgfischer](https://github.com/tgfischer)! - `--only-affected` no longer captures every story when a lockfile change only updates packages the Storybook doesn't use.

- [#470](https://github.com/open-visual-regression/open-visual-regression/pull/470) [`ca77894`](https://github.com/open-visual-regression/open-visual-regression/commit/ca77894dff106369a271838066774cd554d75437) Thanks [@tgfischer](https://github.com/tgfischer)! - Images no longer go missing from snapshots captured under load or alongside animations.

- [#474](https://github.com/open-visual-regression/open-visual-regression/pull/474) [`8d8e5be`](https://github.com/open-visual-regression/open-visual-regression/commit/8d8e5beed481201fcaa798d2c476067c2ec72efb) Thanks [@tgfischer](https://github.com/tgfischer)! - `--only-affected` no longer captures every story when a stylesheet that no story imports changes.

## 0.10.0

### Minor Changes

- [#454](https://github.com/open-visual-regression/open-visual-regression/pull/454) [`7a73f92`](https://github.com/open-visual-regression/open-visual-regression/commit/7a73f92fcdbd28af33cb9b8b0b96b3bc66f9be70) Thanks [@tgfischer](https://github.com/tgfischer)! - External hosts aren't blocked by default. Set `blockExternalRequests` in `ovr.config.ts` to block them, either all (`true`) or all but some (`{ allow: ["images.example.com"] }`), and override it for one story with `parameters.ovr.blockExternalRequests`. Stories that load images or fonts from another host may change once, since those now load.

## 0.9.2

### Patch Changes

- [#448](https://github.com/open-visual-regression/open-visual-regression/pull/448) [`be8ac27`](https://github.com/open-visual-regression/open-visual-regression/commit/be8ac27a964d19ff424025a39be3dfeca562c24e) Thanks [@tgfischer](https://github.com/tgfischer)! - Captures wait for requests a service worker answers, like delayed msw mocks, instead of screenshotting the loading state.

- [#447](https://github.com/open-visual-regression/open-visual-regression/pull/447) [`77ca17f`](https://github.com/open-visual-regression/open-visual-regression/commit/77ca17f0a6e0436fe323d313e495d0288da5f55d) Thanks [@tgfischer](https://github.com/tgfischer)! - Captures load lazy images and iframes up front, so images below the viewport are no longer missing or half-loaded in full-page screenshots.

- [#446](https://github.com/open-visual-regression/open-visual-regression/pull/446) [`644afd4`](https://github.com/open-visual-regression/open-visual-regression/commit/644afd402a84a41334eae028e4abbcba255a3683) Thanks [@tgfischer](https://github.com/tgfischer)! - Captures wait for the DOM to stop changing and for loaded images to decode, not just for the network to go quiet, so a story that renders in waves is no longer captured halfway.

## 0.9.1

### Patch Changes

- [`e688833`](https://github.com/open-visual-regression/open-visual-regression/commit/e688833724d681410ff28162830281f262af43c1) Thanks [@tgfischer](https://github.com/tgfischer)! - Upgrade Playwright to 1.64.1, so the worker runs on Node.js 24.22.1 and captures use Chromium 156.

## 0.9.0

### Minor Changes

- [#403](https://github.com/open-visual-regression/open-visual-regression/pull/403) [`174cc13`](https://github.com/open-visual-regression/open-visual-regression/commit/174cc13e5d17b30efe95bc856a02ccb24519d070) Thanks [@tgfischer](https://github.com/tgfischer)! - `ovr snapshots history` lists the given snapshot and the builds before it, instead of the newest builds on the branch.

## 0.8.0

### Minor Changes

- [#342](https://github.com/open-visual-regression/open-visual-regression/pull/342) [`eed3c48`](https://github.com/open-visual-regression/open-visual-regression/commit/eed3c48eb73163d0037ff240d32dddc579e6d3bf) Thanks [@tgfischer](https://github.com/tgfischer)! - Add `ovr capture storybook` to capture stories locally and check their screenshots are stable.

- [#340](https://github.com/open-visual-regression/open-visual-regression/pull/340) [`f69b1b7`](https://github.com/open-visual-regression/open-visual-regression/commit/f69b1b7233ec7d12ce6d567b6be7b9826deb0619) Thanks [@tgfischer](https://github.com/tgfischer)! - Add `--analyze` to `ovr diffs get` to describe what changed, such as content that moved.

- [#335](https://github.com/open-visual-regression/open-visual-regression/pull/335) [`1b0ed41`](https://github.com/open-visual-regression/open-visual-regression/commit/1b0ed41d23db4137e092959b4eea0c32b2be4473) Thanks [@tgfischer](https://github.com/tgfischer)! - Add `--download <dir>` to `ovr diffs get` and `ovr snapshots get` to save their images locally.

- [#337](https://github.com/open-visual-regression/open-visual-regression/pull/337) [`116b5fa`](https://github.com/open-visual-regression/open-visual-regression/commit/116b5fa50894d3c3ccbef88eb1c1ae437feef5d8) Thanks [@tgfischer](https://github.com/tgfischer)! - Show snapshot flags in `ovr snapshots list` and explain them in `ovr snapshots get`.

- [#329](https://github.com/open-visual-regression/open-visual-regression/pull/329) [`fccbfcc`](https://github.com/open-visual-regression/open-visual-regression/commit/fccbfcc46567472de7a49078064e1a3bdb8cbb63) Thanks [@tgfischer](https://github.com/tgfischer)! - `upload storybook --only-affected` traces Storybook builds made with Rspack through `storybook-builder-rsbuild`.

- [#327](https://github.com/open-visual-regression/open-visual-regression/pull/327) [`7a5880b`](https://github.com/open-visual-regression/open-visual-regression/commit/7a5880b45693cb7646e6012d4d3573a7041dc726) Thanks [@tgfischer](https://github.com/tgfischer)! - `upload storybook --only-affected` traces Storybook builds made with Webpack.

- [#338](https://github.com/open-visual-regression/open-visual-regression/pull/338) [`8f8c3fb`](https://github.com/open-visual-regression/open-visual-regression/commit/8f8c3fb945d6f91412f59d578b9bddf50a894048) Thanks [@tgfischer](https://github.com/tgfischer)! - API responses include the server's version in the `x-ovr-version` header, and the CLI says when a command needs a newer server.

- [#339](https://github.com/open-visual-regression/open-visual-regression/pull/339) [`dd78378`](https://github.com/open-visual-regression/open-visual-regression/commit/dd78378a08d5225a897ba1c8124bc0f8252f913b) Thanks [@tgfischer](https://github.com/tgfischer)! - Add `ovr snapshots history` to show a snapshot's screenshot across recent builds.

### Patch Changes

- [#326](https://github.com/open-visual-regression/open-visual-regression/pull/326) [`23e1da3`](https://github.com/open-visual-regression/open-visual-regression/commit/23e1da30b5606550e9d978e4ed9483907e94c870) Thanks [@tgfischer](https://github.com/tgfischer)! - `upload storybook --only-affected` reads `preview-stats.json` files larger than 512 MB, and says when one can't be parsed instead of calling it missing.

- [#322](https://github.com/open-visual-regression/open-visual-regression/pull/322) [`54c5823`](https://github.com/open-visual-regression/open-visual-regression/commit/54c5823f5c585f0b144ecaf0c60a59d056a7ad66) Thanks [@tgfischer](https://github.com/tgfischer)! - `upload storybook --only-affected` now captures every story for a Webpack or Rspack build instead of failing.

## 0.7.0

### Minor Changes

- [#297](https://github.com/open-visual-regression/open-visual-regression/pull/297) [`3190674`](https://github.com/open-visual-regression/open-visual-regression/commit/3190674f6861f9907a17b18622a0535045167c24) Thanks [@tgfischer](https://github.com/tgfischer)! - Filter `ovr snapshots list` to flaky snapshots or ones with warnings with `--flag flaky` and `--flag warning`.

## 0.6.1

### Patch Changes

- [#271](https://github.com/open-visual-regression/open-visual-regression/pull/271) [`2c8e18d`](https://github.com/open-visual-regression/open-visual-regression/commit/2c8e18dc1a2150f614239d31e843b90980f9aa54) Thanks [@tgfischer](https://github.com/tgfischer)! - `ovr upload` now says which step failed and why, logs each retry, and gives up on a request with no response after 60 seconds.

- [#270](https://github.com/open-visual-regression/open-visual-regression/pull/270) [`8d521a4`](https://github.com/open-visual-regression/open-visual-regression/commit/8d521a4e94f47700f8ed5123accfabd248392c8c) Thanks [@tgfischer](https://github.com/tgfischer)! - Retrying `ovr upload` after a network error no longer creates a duplicate build that cancels the first one.

## 0.6.0

### Minor Changes

- [#266](https://github.com/open-visual-regression/open-visual-regression/pull/266) [`562186d`](https://github.com/open-visual-regression/open-visual-regression/commit/562186d5828bac42e2f0068b4f3750beb016f0a5) Thanks [@tgfischer](https://github.com/tgfischer)! - Add a `waitForTimeout` option to wait a fixed number of milliseconds before a story's screenshot is taken, for stories whose data or images take a while to load. Set it for every story in `ovr.config.ts`, or for one story with `parameters.ovr.waitForTimeout`. Defaults to `0`, at most `30000`.

## 0.5.0

### Minor Changes

- [#242](https://github.com/open-visual-regression/open-visual-regression/pull/242) [`aff53e1`](https://github.com/open-visual-regression/open-visual-regression/commit/aff53e1caa0235dd8c7283d0f8c6eef7cc2352a3) Thanks [@tgfischer](https://github.com/tgfischer)! - Add `upload storybook --only-affected` to capture only the stories a change can affect.

## 0.4.0

### Minor Changes

- [#208](https://github.com/open-visual-regression/open-visual-regression/pull/208) [`f7210db`](https://github.com/open-visual-regression/open-visual-regression/commit/f7210db2b9c93147fe6414209124cb721d2194b5) Thanks [@tgfischer](https://github.com/tgfischer)! - Filter and paginate `builds list`.

  The command only ever returned the first twenty builds and dropped the server's
  next-page cursor, so there was no way to reach an older build from the CLI, and
  it exposed two of the filters the API accepts. It now takes `--status`,
  `--author` and `--search` as well, `--branch` and `--commit` accept several
  values apiece, `--sort` picks the direction, and `--limit`, `--cursor` and
  `--all` walk the pages. A status the server does not recognize is rejected
  before the request is sent, and an empty result reports the filters that
  produced it so a mistyped branch or author is visible rather than silent.

  `--json` now prints `{ builds, total, nextCursor }` instead of a bare array,
  since the page alone cannot say whether more builds match or where to resume.

- [#212](https://github.com/open-visual-regression/open-visual-regression/pull/212) [`4f68d6c`](https://github.com/open-visual-regression/open-visual-regression/commit/4f68d6ccbfdd780bc24d32c55bfec9dcd8378dae) Thanks [@tgfischer](https://github.com/tgfischer)! - Add `ovr diffs get`.

  A snapshot's diff — its pixel diff count, diff percentage and baseline — was
  only visible in the dashboard, so confirming whether a `needs_review` snapshot
  is a real regression or an intentional change meant leaving the terminal.
  `ovr diffs get <snapshotId>` prints all of it, including the baseline's commit
  and a link to it when the project has a git integration, so a diff can be
  sized up from the CLI before deciding whether to open the review page.

- [#209](https://github.com/open-visual-regression/open-visual-regression/pull/209) [`b85db41`](https://github.com/open-visual-regression/open-visual-regression/commit/b85db413bc52d096e48bda83aee74e9be9802a6f) Thanks [@tgfischer](https://github.com/tgfischer)! - Add `ovr snapshots list` and `ovr snapshots counts`.

  A failing build could be found from the CLI but not opened: `builds get` reports
  that a build needs review without saying which of its snapshots changed, so the
  only way from a build ID to an actual regression was the dashboard.

  `snapshots counts` breaks a build down by status, and `snapshots list` prints a
  row per snapshot carrying its story, browser, viewport and the percentage of
  pixels that differ from its baseline. Both take a personal access token, and
  `list` accepts the same filters the dashboard uses — `--status`, `--browser`,
  `--viewport` and `--search` — so `--status needs_review` narrows a build to just
  the snapshots waiting on a decision. Pages are walked with `--limit`, `--cursor`
  and `--all`.

- [#211](https://github.com/open-visual-regression/open-visual-regression/pull/211) [`98243cb`](https://github.com/open-visual-regression/open-visual-regression/commit/98243cb2b6501550f02174ab3d752d60e2beb4e3) Thanks [@tgfischer](https://github.com/tgfischer)! - Add `ovr snapshots get`.

  A snapshot's console and error logs are captured on every build but were not
  reachable from anywhere in the CLI — the dashboard was the only way to see why a
  story errored. `ovr snapshots get <snapshotId>` prints the snapshot's status,
  story, browser, viewport and image path, whether the page threw an uncaught
  error, and its captured logs, so a failing snapshot can be root-caused from a
  build id without opening a browser.

- [#210](https://github.com/open-visual-regression/open-visual-regression/pull/210) [`ebeb1dd`](https://github.com/open-visual-regression/open-visual-regression/commit/ebeb1ddb83c935cd3f0efd6e3b735543c2022c62) Thanks [@tgfischer](https://github.com/tgfischer)! - Rename `ovr snapshot storybook` to `ovr upload storybook`.

  The CLI does not capture anything — it uploads a Storybook build and the server
  screenshots and diffs it — so `snapshot` described the pipeline rather than the
  command, and it sat one letter away from the new `ovr snapshots` group for
  inspecting a build's snapshots.

  `ovr snapshot storybook` still works and behaves identically, including its exit
  codes, but prints a deprecation notice on stderr so stdout stays parseable. It
  will be removed in the next major release.

### Patch Changes

- [#207](https://github.com/open-visual-regression/open-visual-regression/pull/207) [`fac1a51`](https://github.com/open-visual-regression/open-visual-regression/commit/fac1a51aea0200e5df2ed0e1700acff5096c7625) Thanks [@tgfischer](https://github.com/tgfischer)! - Correct the README's documented authentication requirements.

  It claimed every command takes a project-scoped API key, which has not been
  true since `builds list` and `builds get` landed — those read builds through a
  personal access token and reject a project API key outright. The README now
  describes both token kinds and which commands accept each, matching the
  authentication reference page in the docs.

## 0.3.0

### Minor Changes

- [#186](https://github.com/open-visual-regression/open-visual-regression/pull/186) [`4d82876`](https://github.com/open-visual-regression/open-visual-regression/commit/4d828762aa9e5a8e49345d58f2276d18f3467127) Thanks [@tgfischer](https://github.com/tgfischer)! - Add `ovr builds get <buildId>`.

  Prints full detail for one build (status, branch, commit, project, name,
  author, created, and error/canceled-by when present), complementing
  `ovr builds list` — list to find a build, then get it for the full picture.

- [#187](https://github.com/open-visual-regression/open-visual-regression/pull/187) [`ca8a7c2`](https://github.com/open-visual-regression/open-visual-regression/commit/ca8a7c280239a724169d14c8b83d3e0dec35c76f) Thanks [@tgfischer](https://github.com/tgfischer)! - Add `--json` to `ovr builds list` and `ovr builds get`.

  Prints the raw build object(s) instead of the formatted table/text, so a
  script or another program parsing the CLI's output doesn't have to scrape
  plain text.

- [#186](https://github.com/open-visual-regression/open-visual-regression/pull/186) [`4d82876`](https://github.com/open-visual-regression/open-visual-regression/commit/4d828762aa9e5a8e49345d58f2276d18f3467127) Thanks [@tgfischer](https://github.com/tgfischer)! - Add `ovr builds list [--branch <name>] [--commit <sha>]`.

  The CLI only had write-side commands (`snapshot storybook`, upload + poll).
  This lets an agent in a repo checkout ask what OVR thinks about the code it's
  looking at, from a terminal, using a personal access token instead of relying
  on a human to check the web UI.

- [#186](https://github.com/open-visual-regression/open-visual-regression/pull/186) [`4d82876`](https://github.com/open-visual-regression/open-visual-regression/commit/4d828762aa9e5a8e49345d58f2276d18f3467127) Thanks [@tgfischer](https://github.com/tgfischer)! - Let `ovr.config` set a default server URL.

  `snapshot storybook`, `builds list`, and `builds get` all required
  `--server-url` on every invocation. `ovr.config` can now set a `serverUrl`
  used whenever the flag is omitted; passing `--server-url` still overrides it.

### Patch Changes

- [#190](https://github.com/open-visual-regression/open-visual-regression/pull/190) [`3938f6c`](https://github.com/open-visual-regression/open-visual-regression/commit/3938f6c24b176120ca886624cb4df145be85c47a) Thanks [@tgfischer](https://github.com/tgfischer)! - Deduplicate CLI error reporting.

  `snapshot storybook`, `builds list`, and `builds get` each repeated the same
  ORPCError-vs-generic-error formatting in their catch blocks. Extracted into
  `formatCliError`, a pure, tested function shared by all three — no behavior
  change.

- [#189](https://github.com/open-visual-regression/open-visual-regression/pull/189) [`bf346a2`](https://github.com/open-visual-regression/open-visual-regression/commit/bf346a26490a2b02589f94ce714dd8ac54cebf94) Thanks [@tgfischer](https://github.com/tgfischer)! - Show a skipped story on the build as `skipped`.

  A story with `parameters.ovr.skip` produced no snapshot at all, so it vanished
  from the build with nothing to say it had ever been there. It now gets one
  snapshot per story, in a new `skipped` status: nothing is captured, diffed, or
  queued for review, but the story is visible on the build, in the status filter,
  and in the build's snapshot counts.

  The diff-completion check ignores skipped snapshots, so they neither hold a
  build open nor get swept up when one is canceled or reaped.

- [#189](https://github.com/open-visual-regression/open-visual-regression/pull/189) [`bf346a2`](https://github.com/open-visual-regression/open-visual-regression/commit/bf346a26490a2b02589f94ce714dd8ac54cebf94) Thanks [@tgfischer](https://github.com/tgfischer)! - Document `parameters.ovr` on the docs site: where parameters can be set, and
  what `skip` does to a story's baselines.

  Adds `@ovr/storybook-compat/parameters`, the story parameters the worker
  resolves out of a bundle.

## 0.2.1

### Patch Changes

- [#172](https://github.com/open-visual-regression/open-visual-regression/pull/172) [`0803b5c`](https://github.com/open-visual-regression/open-visual-regression/commit/0803b5c13413cb3295db05de9af3c107142d8ade) Thanks [@tgfischer](https://github.com/tgfischer)! - Stop the published CLI from depending on an unpublished package.

  `@ovr/storybook-compat` is an internal, private package, but the CLI declared it
  as a runtime dependency. On publish `workspace:*` is rewritten to a version no
  registry has, so `npm install @open-visual-regression/cli` failed to resolve it.
  The CLI already bundles that code with tsup, the same way it bundles `@ovr/api`,
  so the dependency is now a devDependency and installs resolve cleanly. Nothing
  about the bundled output or the commands changes.

## 0.2.0

### Minor Changes

- [#130](https://github.com/open-visual-regression/open-visual-regression/pull/130) [`a213cfb`](https://github.com/open-visual-regression/open-visual-regression/commit/a213cfbeb43de88f718a45d3445009cfaaa1b08f) Thanks [@tgfischer](https://github.com/tgfischer)! - Require Storybook 8.5 or newer.

  Older builds were never captured correctly — they failed partway through
  processing, after the upload, once per story. They are now rejected up front:
  `ovr snapshot storybook` reports the problem before uploading, and the server
  refuses the build before starting work on it. The error names the version it
  found.

## 0.1.1

### Patch Changes

- [#30](https://github.com/open-visual-regression/open-visual-regression/pull/30) [`2000424`](https://github.com/open-visual-regression/open-visual-regression/commit/20004242b2f33c92b8a6cdf10beb032de5295f71) Thanks [@tgfischer](https://github.com/tgfischer)! - Publish under the `@open-visual-regression` npm organization scope (previously `@ovr/cli`, never published).
