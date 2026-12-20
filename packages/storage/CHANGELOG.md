# @ovr/storage

## 0.1.5

### Patch Changes

- [#764](https://github.com/open-visual-regression/open-visual-regression/pull/764) [`c57184e`](https://github.com/open-visual-regression/open-visual-regression/commit/c57184eaf8b7ba8f2d96c6044faba3938e4f426c) Thanks [@tgfischer](https://github.com/tgfischer)! - Build uploads no longer fail with `400 Bad Request` on rustfs 1.1.0 and other S3-compatible stores that check upload checksums.

## 0.1.4

### Patch Changes

- [#721](https://github.com/open-visual-regression/open-visual-regression/pull/721) [`ba9518f`](https://github.com/open-visual-regression/open-visual-regression/commit/ba9518f1f615e2b61be323d074ff5bbf00c2fe9b) Thanks [@tgfischer](https://github.com/tgfischer)! - Snapshots on iPhone and iPad no longer appear shrunk after moving to the next or previous snapshot. The snapshot API also returns each image's pixel `imageWidth` and `imageHeight`.

## 0.1.3

### Patch Changes

- Updated dependencies []:
  - @ovr/metrics@0.1.2

## 0.1.2

### Patch Changes

- Updated dependencies [[`262896c`](https://github.com/open-visual-regression/open-visual-regression/commit/262896c9d13281d663b35043d978cf28d3577d20)]:
  - @ovr/metrics@0.1.1

## 0.1.1

### Patch Changes

- [#488](https://github.com/open-visual-regression/open-visual-regression/pull/488) [`479d610`](https://github.com/open-visual-regression/open-visual-regression/commit/479d61032e7f4c6a5c7cf446ef412f4caafe4daa) Thanks [@tgfischer](https://github.com/tgfischer)! - Deleting an expired build or project no longer leaves files behind in object storage when the store rejects some deletes, for example when throttled. Leftovers are retried on the next nightly purge.

- [#489](https://github.com/open-visual-regression/open-visual-regression/pull/489) [`4972a24`](https://github.com/open-visual-regression/open-visual-regression/commit/4972a24b5ad6dfd46eb2d1cf9f9464f61c1bbf5c) Thanks [@tgfischer](https://github.com/tgfischer)! - Metrics, alerts, and dashboard panels cover object storage: request failures and latency, deleted files, and files of purged builds or projects left in storage.
