# @ovr/ui

## 0.1.12

### Patch Changes

- [#895](https://github.com/open-visual-regression/open-visual-regression/pull/895) [`aa701a6`](https://github.com/open-visual-regression/open-visual-regression/commit/aa701a68c276258ef703bc8bba4200406272c4a0) Thanks [@tgfischer](https://github.com/tgfischer)! - The insights tab charts how long a snapshot took in main branch builds, next to the median from new builds. Upgrading runs a quick migration that adds a table.

- [#894](https://github.com/open-visual-regression/open-visual-regression/pull/894) [`347212a`](https://github.com/open-visual-regression/open-visual-regression/commit/347212a4cc77e6282e74b6e2c1114fc292bee6b8) Thanks [@tgfischer](https://github.com/tgfischer)! - A new insights tab on the snapshot page shows how the snapshot did in its last 50 builds.

- [#877](https://github.com/open-visual-regression/open-visual-regression/pull/877) [`4865945`](https://github.com/open-visual-regression/open-visual-regression/commit/4865945c7f8f0f31dbdf87b151125f0d304ae26d) Thanks [@tgfischer](https://github.com/tgfischer)! - Sort a build's snapshots by status, name, or duration, in either direction. Previous and next on the snapshot page follow the order you picked.

- [#880](https://github.com/open-visual-regression/open-visual-regression/pull/880) [`0632d68`](https://github.com/open-visual-regression/open-visual-regression/commit/0632d681147e43027d8641134165a2849eee5b6f) Thanks [@tgfischer](https://github.com/tgfischer)! - Hovering the duration line in the slowest snapshots card no longer shows a dot or changes the cursor.

- [#885](https://github.com/open-visual-regression/open-visual-regression/pull/885) [`7eca1ad`](https://github.com/open-visual-regression/open-visual-regression/commit/7eca1adfe6139331820866976a2751250c022796) Thanks [@tgfischer](https://github.com/tgfischer)! - A stacked build waits for its parent build before it's compared, so you can push a whole stack at once.

## 0.1.11

### Patch Changes

- [#852](https://github.com/open-visual-regression/open-visual-regression/pull/852) [`d452c4a`](https://github.com/open-visual-regression/open-visual-regression/commit/d452c4a15a3986de8daa3b2a5d913a0a9be6545e) Thanks [@tgfischer](https://github.com/tgfischer)! - Scrollbars are now dark, like the rest of the app.

## 0.1.10

### Patch Changes

- [#838](https://github.com/open-visual-regression/open-visual-regression/pull/838) [`e49aa1d`](https://github.com/open-visual-regression/open-visual-regression/commit/e49aa1df964328946de1edf7ab4a963e7faf4ed0) Thanks [@tgfischer](https://github.com/tgfischer)! - The overview page lists the 25 slowest snapshots on main, with a small graph of their recent durations. Upgrading replaces an index on the snapshots table. Builds keep running while it does, but it can take a few minutes on large installs.

## 0.1.9

### Patch Changes

- [#827](https://github.com/open-visual-regression/open-visual-regression/pull/827) [`769e3bf`](https://github.com/open-visual-regression/open-visual-regression/commit/769e3bffcf06e9f612917a2c2c5f2714a6e22c27) Thanks [@tgfischer](https://github.com/tgfischer)! - Snapshot counts of 1,000 or more in the build header have a thousands separator, and the coloured squares line up with their labels.

- [#822](https://github.com/open-visual-regression/open-visual-regression/pull/822) [`9892b79`](https://github.com/open-visual-regression/open-visual-regression/commit/9892b790db2bfcc68d274e1a0b999e9c5bcffa00) Thanks [@tgfischer](https://github.com/tgfischer)! - Snapshot cards in the overview page's carousels no longer have their edges cut off when you hover over them or focus them with the keyboard.

## 0.1.8

### Patch Changes

- [#735](https://github.com/open-visual-regression/open-visual-regression/pull/735) [`f7978a3`](https://github.com/open-visual-regression/open-visual-regression/commit/f7978a369d94a0bf1c226a4d0cdeb086f9b17e69) Thanks [@tgfischer](https://github.com/tgfischer)! - Snapshot cards on a build page show a NEW badge when the snapshot had no baseline to compare against.

## 0.1.7

### Patch Changes

- [#690](https://github.com/open-visual-regression/open-visual-regression/pull/690) [`4e4f175`](https://github.com/open-visual-regression/open-visual-regression/commit/4e4f175036e239ca6a64c7438db0580481432f76) Thanks [@tgfischer](https://github.com/tgfischer)! - When any snapshots are flaky, the overview page lists them in a carousel you can page through with the arrow buttons, the arrow keys, or by swiping.

## 0.1.6

### Patch Changes

- [#638](https://github.com/open-visual-regression/open-visual-regression/pull/638) [`95ba77d`](https://github.com/open-visual-regression/open-visual-regression/commit/95ba77d4920f66731b01f7fdb9c25a13cd44b6d7) Thanks [@tgfischer](https://github.com/tgfischer)! - Admins can show a banner above the navigation bar to everyone who's signed in, with inline links like `[#ops](https://...)`, under **Settings → Organization**.

## 0.1.5

### Patch Changes

- [#495](https://github.com/open-visual-regression/open-visual-regression/pull/495) [`88de1b2`](https://github.com/open-visual-regression/open-visual-regression/commit/88de1b27b19f6c33257aca1f54f47363beb91713) Thanks [@tgfischer](https://github.com/tgfischer)! - On small screens, the build page keeps approve and reject in view and moves viewing the Storybook, the latest build, rebuilding and canceling into a menu.

- [#493](https://github.com/open-visual-regression/open-visual-regression/pull/493) [`dfd4571`](https://github.com/open-visual-regression/open-visual-regression/commit/dfd457143f8fddcfbdfc981d8c0e244fe7f3a358) Thanks [@tgfischer](https://github.com/tgfischer)! - Branch builds are compared against main at their merge base, so changes main made after the branch was cut no longer show up as the branch's own. This needs the full git history (`fetch-depth: 0`).

## 0.1.4

### Patch Changes

- [#307](https://github.com/open-visual-regression/open-visual-regression/pull/307) [`1a46b57`](https://github.com/open-visual-regression/open-visual-regression/commit/1a46b5760e151026056a0f7b5162b8991e97806c) Thanks [@tgfischer](https://github.com/tgfischer)! - Show when flaky detection last ran and add a "run now" button to the jobs page. Running saves any unsaved changes first, so it runs with the settings on screen. The button is disabled with a spinner while a run is in progress, and the page refreshes until the run finishes. Starting a run is refused when flaky detection is disabled or already running.

## 0.1.3

### Patch Changes

- [#304](https://github.com/open-visual-regression/open-visual-regression/pull/304) [`8eb78b5`](https://github.com/open-visual-regression/open-visual-regression/commit/8eb78b5d41a752f9e544adf3c2d975ec518de2fa) Thanks [@tgfischer](https://github.com/tgfischer)! - Add a jobs page to the admin settings where flaky detection can be turned on, scheduled and tuned.

## 0.1.2

### Patch Changes

- [#289](https://github.com/open-visual-regression/open-visual-regression/pull/289) [`1550283`](https://github.com/open-visual-regression/open-visual-regression/commit/1550283a9514748c485b49f8084004d1d598b9d6) Thanks [@tgfischer](https://github.com/tgfischer)! - Show a flaky badge on snapshots of flaky stories.

## 0.1.1

### Patch Changes

- [#257](https://github.com/open-visual-regression/open-visual-regression/pull/257) [`4177ca9`](https://github.com/open-visual-regression/open-visual-regression/commit/4177ca9e0503839b9c40b34041ef9e981076edf4) Thanks [@tgfischer](https://github.com/tgfischer)! - Show a warning badge on snapshot cards when the story rendered with an uncaught error.

- [#251](https://github.com/open-visual-regression/open-visual-regression/pull/251) [`12bbb1e`](https://github.com/open-visual-regression/open-visual-regression/commit/12bbb1ee61ebf33b75e1a0741b871ae144376eaf) Thanks [@tgfischer](https://github.com/tgfischer)! - Add a "view baseline" button to the project builds page.

## 0.1.0

### Minor Changes

- [#189](https://github.com/open-visual-regression/open-visual-regression/pull/189) [`bf346a2`](https://github.com/open-visual-regression/open-visual-regression/commit/bf346a26490a2b02589f94ce714dd8ac54cebf94) Thanks [@tgfischer](https://github.com/tgfischer)! - Show a skipped story on the build as `skipped`.

  A story with `parameters.ovr.skip` produced no snapshot at all, so it vanished
  from the build with nothing to say it had ever been there. It now gets one
  snapshot per story, in a new `skipped` status: nothing is captured, diffed, or
  queued for review, but the story is visible on the build, in the status filter,
  and in the build's snapshot counts.

  The diff-completion check ignores skipped snapshots, so they neither hold a
  build open nor get swept up when one is canceled or reaped.
