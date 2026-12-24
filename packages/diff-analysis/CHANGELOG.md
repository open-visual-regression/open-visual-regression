# @ovr/diff-analysis

## 0.0.5

### Patch Changes

- [#795](https://github.com/open-visual-regression/open-visual-regression/pull/795) [`65c14d7`](https://github.com/open-visual-regression/open-visual-regression/commit/65c14d72bccf0aad6cc5706443d9675499f83226) Thanks [@tgfischer](https://github.com/tgfischer)! - Diffs catch color changes they used to miss, like white turning pale yellow or a green getting darker. Some snapshots that passed before may now need review.

## 0.0.4

### Patch Changes

- [#763](https://github.com/open-visual-regression/open-visual-regression/pull/763) [`c80dc03`](https://github.com/open-visual-regression/open-visual-regression/commit/c80dc030c973aa6d1be0f8e6b75a00898c208429) Thanks [@tgfischer](https://github.com/tgfischer)! - Smart diffs mark the element that changed inside an iframe instead of the whole iframe. Diffs against older baselines outline changed areas rather than elements until those baselines are captured again.

## 0.0.3

### Patch Changes

- [#642](https://github.com/open-visual-regression/open-visual-regression/pull/642) [`af99b1b`](https://github.com/open-visual-regression/open-visual-regression/commit/af99b1bc38821be0724272761d8e895a174ab0cf) Thanks [@tgfischer](https://github.com/tgfischer)! - **smart (beta)** diffs outline each element that changed, using a layout captures now store beside each screenshot. Set `OVR_DIFF_ENGINE=image` to keep the previous smart highlight.

- [#623](https://github.com/open-visual-regression/open-visual-regression/pull/623) [`a422f44`](https://github.com/open-visual-regression/open-visual-regression/commit/a422f44c0f1627539381040d76bb550dd34f4a09) Thanks [@tgfischer](https://github.com/tgfischer)! - Diffs tint removed or changed content red on the baseline and added or changed content green on the new snapshot, so moved content and changed spacing read like a code diff. Diffs from before the upgrade keep one overlay.

## 0.0.2

### Patch Changes

- [#616](https://github.com/open-visual-regression/open-visual-regression/pull/616) [`565bff6`](https://github.com/open-visual-regression/open-visual-regression/commit/565bff6b7fd39fe42f387d8d442e51f5a322921a) Thanks [@tgfischer](https://github.com/tgfischer)! - Diff images highlight content that moved because the spacing above it changed, like a margin that shrank, instead of showing a red bar at the bottom of the screenshot.

- [#617](https://github.com/open-visual-regression/open-visual-regression/pull/617) [`a82d0ec`](https://github.com/open-visual-regression/open-visual-regression/commit/a82d0ec010544b066ba0abb18a59745690e73645) Thanks [@tgfischer](https://github.com/tgfischer)! - Diff images tint each area that changed instead of painting individual pixels red, so text that moved or changed stays readable under the highlight.

## 0.0.1

### Patch Changes

- [#589](https://github.com/open-visual-regression/open-visual-regression/pull/589) [`3afcaea`](https://github.com/open-visual-regression/open-visual-regression/commit/3afcaeaad55b57de120525e896376edf6fdba27a) Thanks [@tgfischer](https://github.com/tgfischer)! - Diff images now highlight only what changed. Content pushed down or sideways by a change is no longer painted red.
