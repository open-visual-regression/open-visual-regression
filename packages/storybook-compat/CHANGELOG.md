# @ovr/storybook-compat

## 0.4.6

### Patch Changes

- [#847](https://github.com/open-visual-regression/open-visual-regression/pull/847) [`fe9d5a6`](https://github.com/open-visual-regression/open-visual-regression/commit/fe9d5a680e97e854dad6b81177e62d6b3663bfd9) Thanks [@tgfischer](https://github.com/tgfischer)! - **view code** on the snapshot page opens the snapshot's code on GitHub. It shows for builds uploaded with this CLI version or newer, in projects with a git integration.

## 0.4.5

### Patch Changes

- [#765](https://github.com/open-visual-regression/open-visual-regression/pull/765) [`7d72993`](https://github.com/open-visual-regression/open-visual-regression/commit/7d72993f0961959160f15a742ec8d0d4bc4c554b) Thanks [@tgfischer](https://github.com/tgfischer)! - Stories can set `parameters.ovr.diff.highlight` to `"exact"` or `"smart"` to replace the organization's diff highlight. `parameters.ovr.diff.threshold` replaces the deprecated `diffThreshold`, which still works.

## 0.4.4

### Patch Changes

- [#732](https://github.com/open-visual-regression/open-visual-regression/pull/732) [`e44e868`](https://github.com/open-visual-regression/open-visual-regression/commit/e44e868d69904e015ca74696028d9a6b9b11f1c8) Thanks [@tgfischer](https://github.com/tgfischer)! - Set `reducedMotion: true` in `ovr.config` or a story's `parameters.ovr` to capture with `prefers-reduced-motion: reduce`, so components that honor it no longer differ between captures because of their animations.

## 0.4.3

### Patch Changes

- [#711](https://github.com/open-visual-regression/open-visual-regression/pull/711) [`c36ae3c`](https://github.com/open-visual-regression/open-visual-regression/commit/c36ae3c5a448c11b0c30ae287296b8052dbce351) Thanks [@tgfischer](https://github.com/tgfischer)! - Set `deviceScaleFactor` in `ovr.config.ts` (1 to 3) for sharper snapshots, shown at the same size in the snapshot viewer. Changing it changes every snapshot once.

- [#704](https://github.com/open-visual-regression/open-visual-regression/pull/704) [`2e1a059`](https://github.com/open-visual-regression/open-visual-regression/commit/2e1a059607b72092793500c06e367b57a32cd9d1) Thanks [@tgfischer](https://github.com/tgfischer)! - `--only-affected` no longer captures every story when a `tsconfig` change only adds or edits path aliases the Storybook doesn't use, such as an alias for a new package.

- [#703](https://github.com/open-visual-regression/open-visual-regression/pull/703) [`8e9b5bc`](https://github.com/open-visual-regression/open-visual-regression/commit/8e9b5bc0dceefe3fe96cabe76aeb6168d5edda6e) Thanks [@tgfischer](https://github.com/tgfischer)! - `--only-affected` ignores edits that only change types, comments or formatting, so a type change in a shared module no longer captures every story that uses it.

- [#705](https://github.com/open-visual-regression/open-visual-regression/pull/705) [`5832fc0`](https://github.com/open-visual-regression/open-visual-regression/commit/5832fc07ec1f3872f60bc0e887562020ec77f234) Thanks [@tgfischer](https://github.com/tgfischer)! - `--only-affected` no longer captures every story when a change reaches a story file that has no stories in the build, for example one using `excludeStories`.

- [#701](https://github.com/open-visual-regression/open-visual-regression/pull/701) [`4afef03`](https://github.com/open-visual-regression/open-visual-regression/commit/4afef03d8e89a081fd44f79ab6d7ce0b276abf16) Thanks [@tgfischer](https://github.com/tgfischer)! - `--only-affected` no longer captures every story when a file no story imports changes, like a `package.json` script. Set `onlyAffected.staticDirs` if OVR can't read your Storybook's static folders.

## 0.4.2

### Patch Changes

- [#466](https://github.com/open-visual-regression/open-visual-regression/pull/466) [`8db0612`](https://github.com/open-visual-regression/open-visual-regression/commit/8db0612ae6e6a2cd289a93ea8ec3c2f193f7cb5d) Thanks [@tgfischer](https://github.com/tgfischer)! - `--only-affected` no longer captures every story in some Rspack and Webpack Storybooks for changes that only affect a few stories.

- [#476](https://github.com/open-visual-regression/open-visual-regression/pull/476) [`9caa71f`](https://github.com/open-visual-regression/open-visual-regression/commit/9caa71f69f9f64d008ae71f12ee80650c01cc7ce) Thanks [@tgfischer](https://github.com/tgfischer)! - Stories with a canvas, video, iframe, or shadow DOM are retaken until two screenshots match, so animating charts no longer flake. Set `screenshotStability` in `ovr.config.ts` or `parameters.ovr` to change it.

- [#474](https://github.com/open-visual-regression/open-visual-regression/pull/474) [`8d8e5be`](https://github.com/open-visual-regression/open-visual-regression/commit/8d8e5beed481201fcaa798d2c476067c2ec72efb) Thanks [@tgfischer](https://github.com/tgfischer)! - `--only-affected` no longer captures every story when a stylesheet that no story imports changes.

## 0.4.1

### Patch Changes

- [#454](https://github.com/open-visual-regression/open-visual-regression/pull/454) [`7a73f92`](https://github.com/open-visual-regression/open-visual-regression/commit/7a73f92fcdbd28af33cb9b8b0b96b3bc66f9be70) Thanks [@tgfischer](https://github.com/tgfischer)! - External hosts aren't blocked by default. Set `blockExternalRequests` in `ovr.config.ts` to block them, either all (`true`) or all but some (`{ allow: ["images.example.com"] }`), and override it for one story with `parameters.ovr.blockExternalRequests`. Stories that load images or fonts from another host may change once, since those now load.

## 0.4.0

### Minor Changes

- [#329](https://github.com/open-visual-regression/open-visual-regression/pull/329) [`fccbfcc`](https://github.com/open-visual-regression/open-visual-regression/commit/fccbfcc46567472de7a49078064e1a3bdb8cbb63) Thanks [@tgfischer](https://github.com/tgfischer)! - `upload storybook --only-affected` traces Storybook builds made with Rspack through `storybook-builder-rsbuild`.

- [#327](https://github.com/open-visual-regression/open-visual-regression/pull/327) [`7a5880b`](https://github.com/open-visual-regression/open-visual-regression/commit/7a5880b45693cb7646e6012d4d3573a7041dc726) Thanks [@tgfischer](https://github.com/tgfischer)! - `upload storybook --only-affected` traces Storybook builds made with Webpack.

### Patch Changes

- [#326](https://github.com/open-visual-regression/open-visual-regression/pull/326) [`23e1da3`](https://github.com/open-visual-regression/open-visual-regression/commit/23e1da30b5606550e9d978e4ed9483907e94c870) Thanks [@tgfischer](https://github.com/tgfischer)! - `upload storybook --only-affected` reads `preview-stats.json` files larger than 512 MB, and says when one can't be parsed instead of calling it missing.

- [#322](https://github.com/open-visual-regression/open-visual-regression/pull/322) [`54c5823`](https://github.com/open-visual-regression/open-visual-regression/commit/54c5823f5c585f0b144ecaf0c60a59d056a7ad66) Thanks [@tgfischer](https://github.com/tgfischer)! - `upload storybook --only-affected` now captures every story for a Webpack or Rspack build instead of failing.

## 0.3.0

### Minor Changes

- [#239](https://github.com/open-visual-regression/open-visual-regression/pull/239) [`90758fc`](https://github.com/open-visual-regression/open-visual-regression/commit/90758fcee978338d94b2f5340f7d87b0b3c42159) Thanks [@tgfischer](https://github.com/tgfischer)! - Work out which stories a set of changed files can affect.

## 0.2.0

### Minor Changes

- [#189](https://github.com/open-visual-regression/open-visual-regression/pull/189) [`bf346a2`](https://github.com/open-visual-regression/open-visual-regression/commit/bf346a26490a2b02589f94ce714dd8ac54cebf94) Thanks [@tgfischer](https://github.com/tgfischer)! - Document `parameters.ovr` on the docs site: where parameters can be set, and
  what `skip` does to a story's baselines.

  Adds `@ovr/storybook-compat/parameters`, the story parameters the worker
  resolves out of a bundle.
