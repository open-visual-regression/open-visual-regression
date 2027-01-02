# @ovr/bull-board

## 0.1.47

### Patch Changes

- Updated dependencies [[`111e5fc`](https://github.com/open-visual-regression/open-visual-regression/commit/111e5fcc249198b713d308348f5b7c53e8d36b39)]:
  - @ovr/queue@0.4.22

## 0.1.46

### Patch Changes

- Updated dependencies []:
  - @ovr/queue@0.4.21

## 0.1.45

### Patch Changes

- Updated dependencies [[`7eca1ad`](https://github.com/open-visual-regression/open-visual-regression/commit/7eca1adfe6139331820866976a2751250c022796)]:
  - @ovr/queue@0.4.20

## 0.1.44

### Patch Changes

- Updated dependencies [[`fe9d5a6`](https://github.com/open-visual-regression/open-visual-regression/commit/fe9d5a680e97e854dad6b81177e62d6b3663bfd9)]:
  - @ovr/queue@0.4.19

## 0.1.43

### Patch Changes

- Updated dependencies []:
  - @ovr/queue@0.4.18

## 0.1.42

### Patch Changes

- [#789](https://github.com/open-visual-regression/open-visual-regression/pull/789) [`d78d36a`](https://github.com/open-visual-regression/open-visual-regression/commit/d78d36a80ffccbe88f451c85e74d2813badfa79a) Thanks [@tgfischer](https://github.com/tgfischer)! - The optional queue inspector runs Bull Board 9, and the metrics endpoints run OpenTelemetry 3. Metric names and labels stay the same.

- [#791](https://github.com/open-visual-regression/open-visual-regression/pull/791) [`59287d2`](https://github.com/open-visual-regression/open-visual-regression/commit/59287d29c32f3e0611dde76d5915f5729b361399) Thanks [@tgfischer](https://github.com/tgfischer)! - Background jobs run on BullMQ 6, and queued jobs carry over. The `ovr_queue_jobs` metric no longer reports `state="paused"`, which was always zero, so drop it from any alerts.
- Updated dependencies [[`59287d2`](https://github.com/open-visual-regression/open-visual-regression/commit/59287d29c32f3e0611dde76d5915f5729b361399)]:
  - @ovr/queue@0.4.17

## 0.1.41

### Patch Changes

- Updated dependencies [[`07870f6`](https://github.com/open-visual-regression/open-visual-regression/commit/07870f666ef6f72d00ef1826bddc152d3ca3e078)]:
  - @ovr/queue@0.4.16

## 0.1.40

### Patch Changes

- Updated dependencies []:
  - @ovr/queue@0.4.15

## 0.1.39

### Patch Changes

- [#748](https://github.com/open-visual-regression/open-visual-regression/pull/748) [`2e84557`](https://github.com/open-visual-regression/open-visual-regression/commit/2e8455749c3405335faf7cb914f6fadb0f84691f) Thanks [@tgfischer](https://github.com/tgfischer)! - Docker images run Node.js 26.15.1, the latest LTS with its security fixes. The worker image now uses this version too, instead of the older Node.js bundled with Playwright.
- Updated dependencies []:
  - @ovr/queue@0.4.14

## 0.1.38

### Patch Changes

- Updated dependencies []:
  - @ovr/queue@0.4.13

## 0.1.37

### Patch Changes

- Updated dependencies [[`c36ae3c`](https://github.com/open-visual-regression/open-visual-regression/commit/c36ae3c5a448c11b0c30ae287296b8052dbce351)]:
  - @ovr/queue@0.4.12

## 0.1.36

### Patch Changes

- Updated dependencies []:
  - @ovr/queue@0.4.11

## 0.1.35

### Patch Changes

- Updated dependencies [[`f603814`](https://github.com/open-visual-regression/open-visual-regression/commit/f60381443210b09c406f9a1a8e9ad0f38a2f337f)]:
  - @ovr/queue@0.4.10

## 0.1.34

### Patch Changes

- Updated dependencies []:
  - @ovr/queue@0.4.9

## 0.1.33

### Patch Changes

- Updated dependencies []:
  - @ovr/queue@0.4.8

## 0.1.32

### Patch Changes

- Updated dependencies []:
  - @ovr/queue@0.4.7

## 0.1.31

### Patch Changes

- Updated dependencies []:
  - @ovr/queue@0.4.6

## 0.1.30

### Patch Changes

- Updated dependencies []:
  - @ovr/queue@0.4.5

## 0.1.29

### Patch Changes

- Updated dependencies [[`2ae3015`](https://github.com/open-visual-regression/open-visual-regression/commit/2ae3015eebfe913bcfe8cbdb8e3ee150032e9486)]:
  - @ovr/logger@0.1.1
  - @ovr/queue@0.4.4

## 0.1.28

### Patch Changes

- Updated dependencies []:
  - @ovr/queue@0.4.3

## 0.1.27

### Patch Changes

- [#541](https://github.com/open-visual-regression/open-visual-regression/pull/541) [`e8e659f`](https://github.com/open-visual-regression/open-visual-regression/commit/e8e659f44e0605e321a0f5032edaf2dbc4a221b7) Thanks [@tgfischer](https://github.com/tgfischer)! - The web, worker, and bull-board Docker images run on Node.js 26 LTS instead of Node.js 24.
- Updated dependencies []:
  - @ovr/queue@0.4.2

## 0.1.26

### Patch Changes

- Updated dependencies []:
  - @ovr/queue@0.4.1

## 0.1.25

### Patch Changes

- Updated dependencies [[`760dd6b`](https://github.com/open-visual-regression/open-visual-regression/commit/760dd6b606563e58e2ffd6653a771d7794f064c4)]:
  - @ovr/queue@0.4.0

## 0.1.24

### Patch Changes

- Updated dependencies []:
  - @ovr/queue@0.3.1

## 0.1.23

### Patch Changes

- Updated dependencies [[`76aff77`](https://github.com/open-visual-regression/open-visual-regression/commit/76aff77e121d44d4f776a1147bac5563074dba78)]:
  - @ovr/queue@0.3.0

## 0.1.22

### Patch Changes

- Updated dependencies [[`9caa71f`](https://github.com/open-visual-regression/open-visual-regression/commit/9caa71f69f9f64d008ae71f12ee80650c01cc7ce)]:
  - @ovr/queue@0.2.9

## 0.1.21

### Patch Changes

- Updated dependencies [[`7a73f92`](https://github.com/open-visual-regression/open-visual-regression/commit/7a73f92fcdbd28af33cb9b8b0b96b3bc66f9be70), [`3ecc66d`](https://github.com/open-visual-regression/open-visual-regression/commit/3ecc66d08cd328b884dfe15560d7ed8ef9f0c2da)]:
  - @ovr/queue@0.2.8

## 0.1.20

### Patch Changes

- Updated dependencies [[`8bb7448`](https://github.com/open-visual-regression/open-visual-regression/commit/8bb74484257bc01831da1207be516dd01c3ad21c), [`79276f2`](https://github.com/open-visual-regression/open-visual-regression/commit/79276f236ad32d79fab0b5ad9494697490b2d562)]:
  - @ovr/queue@0.2.7

## 0.1.19

### Patch Changes

- [#429](https://github.com/open-visual-regression/open-visual-regression/pull/429) [`5c06f39`](https://github.com/open-visual-regression/open-visual-regression/commit/5c06f390a44b69f3aa0b8a7be22391528a45dfba) Thanks [@tgfischer](https://github.com/tgfischer)! - Docker images now run on Node.js 24.22.1, which includes the October 2026 Node.js security fixes.

- Updated dependencies [[`c6930b4`](https://github.com/open-visual-regression/open-visual-regression/commit/c6930b404c01abf9b6a25cda64ce6a31c405edbd)]:
  - @ovr/queue@0.2.6

## 0.1.18

### Patch Changes

- Updated dependencies [[`26e384d`](https://github.com/open-visual-regression/open-visual-regression/commit/26e384dce69f59d73896bf27bb95860329bab761)]:
  - @ovr/queue@0.2.5

## 0.1.17

### Patch Changes

- Updated dependencies []:
  - @ovr/queue@0.2.4

## 0.1.16

### Patch Changes

- Updated dependencies []:
  - @ovr/queue@0.2.3

## 0.1.15

### Patch Changes

- Updated dependencies []:
  - @ovr/queue@0.2.2

## 0.1.14

### Patch Changes

- Updated dependencies []:
  - @ovr/queue@0.2.1

## 0.1.13

### Patch Changes

- Updated dependencies [[`1a46b57`](https://github.com/open-visual-regression/open-visual-regression/commit/1a46b5760e151026056a0f7b5162b8991e97806c)]:
  - @ovr/queue@0.2.0

## 0.1.12

### Patch Changes

- Updated dependencies [[`f059de4`](https://github.com/open-visual-regression/open-visual-regression/commit/f059de4dd22306ed975024b2680bd1d25d6fcfaa), [`990c406`](https://github.com/open-visual-regression/open-visual-regression/commit/990c406d9b44c6c258fcc84b05d97497381306fe), [`839acca`](https://github.com/open-visual-regression/open-visual-regression/commit/839accaa17ba3e735f64cc62fdad9665a1e5d48c)]:
  - @ovr/queue@0.1.11

## 0.1.11

### Patch Changes

- Updated dependencies [[`2188523`](https://github.com/open-visual-regression/open-visual-regression/commit/21885235b03d37d3bb2c8cca94cecf7d570cbd91)]:
  - @ovr/queue@0.1.10

## 0.1.10

### Patch Changes

- Updated dependencies [[`01010bd`](https://github.com/open-visual-regression/open-visual-regression/commit/01010bdea54b07eda9bb4b2b131abd1055ee82a1)]:
  - @ovr/queue@0.1.9

## 0.1.9

### Patch Changes

- Updated dependencies []:
  - @ovr/queue@0.1.8

## 0.1.8

### Patch Changes

- Updated dependencies [[`16d2294`](https://github.com/open-visual-regression/open-visual-regression/commit/16d22944b317faf70e5b54f256231c4f73816aee)]:
  - @ovr/queue@0.1.7

## 0.1.7

### Patch Changes

- Updated dependencies []:
  - @ovr/queue@0.1.6

## 0.1.6

### Patch Changes

- [#233](https://github.com/open-visual-regression/open-visual-regression/pull/233) [`7237920`](https://github.com/open-visual-regression/open-visual-regression/commit/72379203107e43351fbcc25628fccd0d1295bde7) Thanks [@tgfischer](https://github.com/tgfischer)! - Support Redis Cluster. Set `REDIS_MODE=cluster`, or `redis.mode: cluster` in the Helm chart.

- Updated dependencies [[`7237920`](https://github.com/open-visual-regression/open-visual-regression/commit/72379203107e43351fbcc25628fccd0d1295bde7)]:
  - @ovr/queue@0.1.5

## 0.1.5

### Patch Changes

- Updated dependencies [[`2273afc`](https://github.com/open-visual-regression/open-visual-regression/commit/2273afc3e92f607a538bb5ca7c7f931495b476d1)]:
  - @ovr/queue@0.1.4

## 0.1.4

### Patch Changes

- Updated dependencies []:
  - @ovr/queue@0.1.3

## 0.1.3

### Patch Changes

- Updated dependencies []:
  - @ovr/queue@0.1.2

## 0.1.2

### Patch Changes

- Updated dependencies []:
  - @ovr/queue@0.1.1

## 0.1.1

### Patch Changes

- [#139](https://github.com/open-visual-regression/open-visual-regression/pull/139) [`81b2201`](https://github.com/open-visual-regression/open-visual-regression/commit/81b220148f98e4e35ac49462af112719c088d1ff) Thanks [@tgfischer](https://github.com/tgfischer)! - Route all remaining logging through the shared application logger.

  better-auth wrote to its own console logger, and the worker, the builds
  retention module and bull-board wrote to `console` directly. That output
  ignored `LOG_LEVEL` and did not match the structured format everything else
  emits. It now goes through `@ovr/logger`.

  The `ovr` CLI and the database migrate script still write to `console`, since
  that output is the program's own interface rather than logging.
