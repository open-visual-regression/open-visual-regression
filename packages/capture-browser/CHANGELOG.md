# @ovr/capture-browser

## 0.0.20

### Patch Changes

- [#901](https://github.com/open-visual-regression/open-visual-regression/pull/901) [`4b3870f`](https://github.com/open-visual-regression/open-visual-regression/commit/4b3870f0f36eb14244f1632522d7be2add395806) Thanks [@tgfischer](https://github.com/tgfischer)! - Screenshots wait for images that only start loading once an animation ends, so those images are no longer missing from some builds.

- [#904](https://github.com/open-visual-regression/open-visual-regression/pull/904) [`978b1b2`](https://github.com/open-visual-regression/open-visual-regression/commit/978b1b2f99c7ffcd4bc2c1652a2c16a0802b5ad2) Thanks [@tgfischer](https://github.com/tgfischer)! - Large background images are no longer blank in some WebKit screenshots. With `ovr capture storybook`, that needs Playwright 1.66.1 or later. Snapshots approved with a blank image change once.

## 0.0.19

### Patch Changes

- [#881](https://github.com/open-visual-regression/open-visual-regression/pull/881) [`da4a25f`](https://github.com/open-visual-regression/open-visual-regression/commit/da4a25f735ac457add51edea6290e8532fb8e266) Thanks [@tgfischer](https://github.com/tgfischer)! - Snapshots no longer fail when a page logs thousands of messages. The logs keep the first 1,000 console messages and 1,000 page errors, and say how many were dropped.

## 0.0.18

### Patch Changes

- Updated dependencies [[`fe9d5a6`](https://github.com/open-visual-regression/open-visual-regression/commit/fe9d5a680e97e854dad6b81177e62d6b3663bfd9)]:
  - @ovr/storybook-compat@0.4.6

## 0.0.17

### Patch Changes

- [#794](https://github.com/open-visual-regression/open-visual-regression/pull/794) [`1874c6c`](https://github.com/open-visual-regression/open-visual-regression/commit/1874c6c851971e1ae34dad7a982747a1d5029491) Thanks [@tgfischer](https://github.com/tgfischer)! - Captures run on Playwright 1.66 and its newer Chromium. Some snapshots may change once where the new browser draws them differently.
- Updated dependencies [[`65c14d7`](https://github.com/open-visual-regression/open-visual-regression/commit/65c14d72bccf0aad6cc5706443d9675499f83226)]:
  - @ovr/diff-analysis@0.0.5

## 0.0.16

### Patch Changes

- [#766](https://github.com/open-visual-regression/open-visual-regression/pull/766) [`07870f6`](https://github.com/open-visual-regression/open-visual-regression/commit/07870f666ef6f72d00ef1826bddc152d3ca3e078) Thanks [@tgfischer](https://github.com/tgfischer)! - `ovr.config` groups diff settings under `diff`: `diff.threshold` replaces the deprecated `diffThreshold`, which still works with a warning, and `diff.highlight` replaces the organization's diff highlight for a build.

- [#763](https://github.com/open-visual-regression/open-visual-regression/pull/763) [`c80dc03`](https://github.com/open-visual-regression/open-visual-regression/commit/c80dc030c973aa6d1be0f8e6b75a00898c208429) Thanks [@tgfischer](https://github.com/tgfischer)! - Smart diffs mark the element that changed inside an iframe instead of the whole iframe. Diffs against older baselines outline changed areas rather than elements until those baselines are captured again.

- [#765](https://github.com/open-visual-regression/open-visual-regression/pull/765) [`7d72993`](https://github.com/open-visual-regression/open-visual-regression/commit/7d72993f0961959160f15a742ec8d0d4bc4c554b) Thanks [@tgfischer](https://github.com/tgfischer)! - Stories can set `parameters.ovr.diff.highlight` to `"exact"` or `"smart"` to replace the organization's diff highlight. `parameters.ovr.diff.threshold` replaces the deprecated `diffThreshold`, which still works.
- Updated dependencies [[`c57184e`](https://github.com/open-visual-regression/open-visual-regression/commit/c57184eaf8b7ba8f2d96c6044faba3938e4f426c), [`c80dc03`](https://github.com/open-visual-regression/open-visual-regression/commit/c80dc030c973aa6d1be0f8e6b75a00898c208429), [`7d72993`](https://github.com/open-visual-regression/open-visual-regression/commit/7d72993f0961959160f15a742ec8d0d4bc4c554b)]:
  - @ovr/storage@0.1.5
  - @ovr/diff-analysis@0.0.4
  - @ovr/storybook-compat@0.4.5

## 0.0.15

### Patch Changes

- [#732](https://github.com/open-visual-regression/open-visual-regression/pull/732) [`e44e868`](https://github.com/open-visual-regression/open-visual-regression/commit/e44e868d69904e015ca74696028d9a6b9b11f1c8) Thanks [@tgfischer](https://github.com/tgfischer)! - Set `reducedMotion: true` in `ovr.config` or a story's `parameters.ovr` to capture with `prefers-reduced-motion: reduce`, so components that honor it no longer differ between captures because of their animations.
- Updated dependencies [[`e44e868`](https://github.com/open-visual-regression/open-visual-regression/commit/e44e868d69904e015ca74696028d9a6b9b11f1c8)]:
  - @ovr/storybook-compat@0.4.4

## 0.0.14

### Patch Changes

- [#726](https://github.com/open-visual-regression/open-visual-regression/pull/726) [`8f65a15`](https://github.com/open-visual-regression/open-visual-regression/commit/8f65a1514268392d86453a7e996a2e4fb803b455) Thanks [@tgfischer](https://github.com/tgfischer)! - In Chromium, a snapshot no longer waits 5 seconds or warns that an image request never finished when the browser replaced that request with another for the same image.

- [#726](https://github.com/open-visual-regression/open-visual-regression/pull/726) [`8f65a15`](https://github.com/open-visual-regression/open-visual-regression/commit/8f65a1514268392d86453a7e996a2e4fb803b455) Thanks [@tgfischer](https://github.com/tgfischer)! - In Chromium, a responsive image (`srcset`) no longer shows a larger size an earlier story loaded in place of the one that fits its viewport. Snapshots with responsive images may change once.

## 0.0.13

### Patch Changes

- Updated dependencies [[`ba9518f`](https://github.com/open-visual-regression/open-visual-regression/commit/ba9518f1f615e2b61be323d074ff5bbf00c2fe9b)]:
  - @ovr/storage@0.1.4

## 0.0.12

### Patch Changes

- Updated dependencies [[`c36ae3c`](https://github.com/open-visual-regression/open-visual-regression/commit/c36ae3c5a448c11b0c30ae287296b8052dbce351), [`2e1a059`](https://github.com/open-visual-regression/open-visual-regression/commit/2e1a059607b72092793500c06e367b57a32cd9d1), [`8e9b5bc`](https://github.com/open-visual-regression/open-visual-regression/commit/8e9b5bc0dceefe3fe96cabe76aeb6168d5edda6e), [`5832fc0`](https://github.com/open-visual-regression/open-visual-regression/commit/5832fc07ec1f3872f60bc0e887562020ec77f234), [`4afef03`](https://github.com/open-visual-regression/open-visual-regression/commit/4afef03d8e89a081fd44f79ab6d7ce0b276abf16)]:
  - @ovr/storybook-compat@0.4.3

## 0.0.11

### Patch Changes

- [#605](https://github.com/open-visual-regression/open-visual-regression/pull/605) [`9dbf4c8`](https://github.com/open-visual-regression/open-visual-regression/commit/9dbf4c8712b36b15d2f6f3a20161c5c78473a8a4) Thanks [@tgfischer](https://github.com/tgfischer)! - Reloading Storybook during a capture reuses the bundle the browser already loaded, so `ovr capture storybook --repeat` and browser relaunches no longer download and parse the whole bundle again.

## 0.0.10

### Patch Changes

- [#642](https://github.com/open-visual-regression/open-visual-regression/pull/642) [`af99b1b`](https://github.com/open-visual-regression/open-visual-regression/commit/af99b1bc38821be0724272761d8e895a174ab0cf) Thanks [@tgfischer](https://github.com/tgfischer)! - **smart (beta)** diffs outline each element that changed, using a layout captures now store beside each screenshot. Set `OVR_DIFF_ENGINE=image` to keep the previous smart highlight.
- Updated dependencies [[`af99b1b`](https://github.com/open-visual-regression/open-visual-regression/commit/af99b1bc38821be0724272761d8e895a174ab0cf), [`a422f44`](https://github.com/open-visual-regression/open-visual-regression/commit/a422f44c0f1627539381040d76bb550dd34f4a09)]:
  - @ovr/diff-analysis@0.0.3

## 0.0.9

### Patch Changes

- [#596](https://github.com/open-visual-regression/open-visual-regression/pull/596) [`4690df1`](https://github.com/open-visual-regression/open-visual-regression/commit/4690df1c69f03c4a8d6b73c287d1b04e1b8caaab) Thanks [@tgfischer](https://github.com/tgfischer)! - `ovr_snapshots_captured_total` counts snapshots whose page failed, such as a failing interaction, as `render_error` instead of `success`, and `ovr_diffs_compared_total` counts diffs skipped for that reason as `render_error` instead of `error`. Worker logs include the failure's kind and message, and log render timeouts as warnings.
- Updated dependencies []:
  - @ovr/storage@0.1.3

## 0.0.8

### Patch Changes

- [#506](https://github.com/open-visual-regression/open-visual-regression/pull/506) [`b878f4b`](https://github.com/open-visual-regression/open-visual-regression/commit/b878f4b37b5b0d6b0a0a6f00aca707d18293ffb2) Thanks [@tgfischer](https://github.com/tgfischer)! - Capture stops waiting for a request after 5 seconds instead of 15. Set `OVR_CAPTURE_REQUEST_TIMEOUT_MS=15000` on the worker to keep the previous limit.

- [#505](https://github.com/open-visual-regression/open-visual-regression/pull/505) [`cdc9485`](https://github.com/open-visual-regression/open-visual-regression/commit/cdc9485f1edadb4a2005e0c1c90b3b30248defb9) Thanks [@tgfischer](https://github.com/tgfischer)! - A snapshot's logs now list any request that never finished loading, so you can find the broken URLs its screenshot may be missing.

- [#504](https://github.com/open-visual-regression/open-visual-regression/pull/504) [`8bec07e`](https://github.com/open-visual-regression/open-visual-regression/commit/8bec07ed623a5324f219f867a469cdf4f8298668) Thanks [@tgfischer](https://github.com/tgfischer)! - Stories that show the same image from a host that never finishes responding no longer each wait out the full settle time. Once capture gives up on the image, later stories skip it.

- Updated dependencies []:
  - @ovr/storage@0.1.2

## 0.0.7

### Patch Changes

- Updated dependencies [[`479d610`](https://github.com/open-visual-regression/open-visual-regression/commit/479d61032e7f4c6a5c7cf446ef412f4caafe4daa), [`4972a24`](https://github.com/open-visual-regression/open-visual-regression/commit/4972a24b5ad6dfd46eb2d1cf9f9464f61c1bbf5c)]:
  - @ovr/storage@0.1.1

## 0.0.6

### Patch Changes

- [#470](https://github.com/open-visual-regression/open-visual-regression/pull/470) [`ca77894`](https://github.com/open-visual-regression/open-visual-regression/commit/ca77894dff106369a271838066774cd554d75437) Thanks [@tgfischer](https://github.com/tgfischer)! - Images no longer go missing from snapshots captured under load or alongside animations.

- [#476](https://github.com/open-visual-regression/open-visual-regression/pull/476) [`9caa71f`](https://github.com/open-visual-regression/open-visual-regression/commit/9caa71f69f9f64d008ae71f12ee80650c01cc7ce) Thanks [@tgfischer](https://github.com/tgfischer)! - Stories with a canvas, video, iframe, or shadow DOM are retaken until two screenshots match, so animating charts no longer flake. Set `screenshotStability` in `ovr.config.ts` or `parameters.ovr` to change it.

- Updated dependencies [[`8db0612`](https://github.com/open-visual-regression/open-visual-regression/commit/8db0612ae6e6a2cd289a93ea8ec3c2f193f7cb5d), [`9caa71f`](https://github.com/open-visual-regression/open-visual-regression/commit/9caa71f69f9f64d008ae71f12ee80650c01cc7ce), [`8d8e5be`](https://github.com/open-visual-regression/open-visual-regression/commit/8d8e5beed481201fcaa798d2c476067c2ec72efb)]:
  - @ovr/storybook-compat@0.4.2

## 0.0.5

### Patch Changes

- [#454](https://github.com/open-visual-regression/open-visual-regression/pull/454) [`7a73f92`](https://github.com/open-visual-regression/open-visual-regression/commit/7a73f92fcdbd28af33cb9b8b0b96b3bc66f9be70) Thanks [@tgfischer](https://github.com/tgfischer)! - External hosts aren't blocked by default. Set `blockExternalRequests` in `ovr.config.ts` to block them, either all (`true`) or all but some (`{ allow: ["images.example.com"] }`), and override it for one story with `parameters.ovr.blockExternalRequests`. Stories that load images or fonts from another host may change once, since those now load.

- Updated dependencies [[`7a73f92`](https://github.com/open-visual-regression/open-visual-regression/commit/7a73f92fcdbd28af33cb9b8b0b96b3bc66f9be70)]:
  - @ovr/storybook-compat@0.4.1

## 0.0.4

### Patch Changes

- [#452](https://github.com/open-visual-regression/open-visual-regression/pull/452) [`6084a1e`](https://github.com/open-visual-regression/open-visual-regression/commit/6084a1e6b626ee8e834ce539acac16693ef708fa) Thanks [@tgfischer](https://github.com/tgfischer)! - Capture browsers that fail to close are now force-killed, so they no longer leak memory in the worker.

## 0.0.3

### Patch Changes

- [#448](https://github.com/open-visual-regression/open-visual-regression/pull/448) [`be8ac27`](https://github.com/open-visual-regression/open-visual-regression/commit/be8ac27a964d19ff424025a39be3dfeca562c24e) Thanks [@tgfischer](https://github.com/tgfischer)! - Captures wait for requests a service worker answers, like delayed msw mocks, instead of screenshotting the loading state.

- [#447](https://github.com/open-visual-regression/open-visual-regression/pull/447) [`77ca17f`](https://github.com/open-visual-regression/open-visual-regression/commit/77ca17f0a6e0436fe323d313e495d0288da5f55d) Thanks [@tgfischer](https://github.com/tgfischer)! - Captures load lazy images and iframes up front, so images below the viewport are no longer missing or half-loaded in full-page screenshots.

- [#446](https://github.com/open-visual-regression/open-visual-regression/pull/446) [`644afd4`](https://github.com/open-visual-regression/open-visual-regression/commit/644afd402a84a41334eae028e4abbcba255a3683) Thanks [@tgfischer](https://github.com/tgfischer)! - Captures wait for the DOM to stop changing and for loaded images to decode, not just for the network to go quiet, so a story that renders in waves is no longer captured halfway.

## 0.0.2

### Patch Changes

- [`e688833`](https://github.com/open-visual-regression/open-visual-regression/commit/e688833724d681410ff28162830281f262af43c1) Thanks [@tgfischer](https://github.com/tgfischer)! - Upgrade Playwright to 1.64.1, so the worker runs on Node.js 24.22.1 and captures use Chromium 156.

## 0.0.1

### Patch Changes

- Updated dependencies [[`23e1da3`](https://github.com/open-visual-regression/open-visual-regression/commit/23e1da30b5606550e9d978e4ed9483907e94c870), [`fccbfcc`](https://github.com/open-visual-regression/open-visual-regression/commit/fccbfcc46567472de7a49078064e1a3bdb8cbb63), [`54c5823`](https://github.com/open-visual-regression/open-visual-regression/commit/54c5823f5c585f0b144ecaf0c60a59d056a7ad66), [`7a5880b`](https://github.com/open-visual-regression/open-visual-regression/commit/7a5880b45693cb7646e6012d4d3573a7041dc726)]:
  - @ovr/storybook-compat@0.4.0
