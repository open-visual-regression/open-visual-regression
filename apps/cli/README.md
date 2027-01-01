# @open-visual-regression/cli

CLI for [Open Visual Regression](https://github.com/open-visual-regression/open-visual-regression). Uploads a Storybook build, and lists and inspects builds afterward.

## Install

```sh
npm install -D @open-visual-regression/cli
```

Or run it without installing via `npx @open-visual-regression/cli`.

## Authentication

Every command reads its credential from `OVR_API_KEY`:

```sh
export OVR_API_KEY=...
```

OVR has two kinds of tokens. A command accepts only one kind and rejects the other.

| Token | Created from | Used by |
|-------|--------------|---------|
| Project API key | A project's settings page | `ovr upload storybook` |
| Personal access token | Your account's access tokens settings page | every `ovr builds`, `ovr snapshots` and `ovr diffs` command |

A personal access token belongs to you, not a project — it can read builds across every project you have access to. For now it only grants read access to builds.

## Commands

- `ovr upload storybook` uploads a Storybook build and reports the result — see [Storybook](#storybook) below
- `ovr builds` lists and inspects builds — full reference at [docs.openvisualregression.com](https://docs.openvisualregression.com/cli/builds)
- `ovr snapshots` lists, counts and inspects a build's snapshots — full reference at [docs.openvisualregression.com](https://docs.openvisualregression.com/cli/snapshots)
- `ovr diffs` inspects a snapshot's diff against its baseline — full reference at [docs.openvisualregression.com](https://docs.openvisualregression.com/cli/diffs)

## Config

An `ovr.config.ts` (or `.js`/`.mjs`) file in the directory you run the CLI from controls capture viewports, the diff threshold, and how long to wait before each screenshot:

```ts
// ovr.config.ts
import { defineConfig } from "@open-visual-regression/cli/config";

export default defineConfig({
  viewports: [
    { name: "desktop", width: 1280 },
    { name: "mobile", width: 375, browser: "webkit" },
  ],
  defaultViewports: ["desktop"],
  diff: { threshold: 0.05 },
});
```

### `ovr.config.ts` options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `viewports` | `Viewport[]` | `[]` | Every viewport available, named or not |
| `defaultViewports` | `string[]` | every named viewport | Names from `viewports` captured automatically for every story |
| `diff.threshold` | `number`, `[0.01, 1]` | `0.05` | Percentage of pixels that may differ before a snapshot needs review, so `0.05` is 0.05% |
| `diff.highlight` | `"exact" \| "smart"` | `"smart"` | How diff images mark what changed |
| `diffThreshold` | `number` | | Deprecated. Use `diff.threshold` |
| `waitForTimeout` | `number`, `[0, 30000]` | `0` | Milliseconds to wait before each screenshot, e.g. for slow-loading data or images |

### `Viewport` fields

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `name` | `string` | | References this viewport from `defaultViewports` or a story override |
| `browser` | `"chromium" \| "firefox" \| "webkit"` | `"chromium"` | |
| `width` | `number` | | |
| `height` | `number` | full page | Omit to capture the full page height instead of a fixed crop |

Unnamed viewports (no `name`) are always opt-in: they can't be referenced by `defaultViewports`, only added inline via a story override.

## Storybook

Requires a Storybook 8.5+ static build (`storybook build`). Older builds are rejected
before upload, with the detected version in the error.

This command was called `ovr snapshot storybook` before. That name still works and
behaves identically, but it prints a deprecation notice and will be removed in a future
release.

### Usage

```sh
ovr upload storybook \
  --dir storybook-static \
  --server-url https://ovr.example.com \
  --branch "$BRANCH" \
  --commit "$COMMIT_SHA" \
  --name "$(git log -1 --pretty=%s)" \
  --author "$(git log -1 --pretty=%an)"
```

### Flags

| Flag | Required | Default | Description |
|------|----------|---------|-------------|
| `-d, --dir <path>` | yes | | Path to the Storybook static build output |
| `--server-url <url>` | yes | | OVR server URL |
| `--branch <name>` | yes | | Branch name |
| `--commit <sha>` | yes | | Commit SHA |
| `--pull-request <number>` | no | | Pull request number |
| `--base-branch <name>` | no | | Branch the pull request merges into. In a stack, the build is compared with that branch's build |
| `--name <name>` | yes | | Build name, e.g. the commit message |
| `--author <author>` | no | | Commit author |
| `--wait` | no | `false` | Wait for the build to finish processing before exiting |
| `--timeout <seconds>` | no | `600` | Maximum seconds to wait for the build result (with `--wait`) |
| `-c, --config <path>` | no | auto-detected | Path to `ovr.config.ts`/`.js`/`.mjs` |

The command uploads the build, then prints the build page URL and exits `0` as soon as the build is published — it doesn't wait for processing or review. Pass `--wait` to block until the build resolves or `--timeout` elapses instead; exit code then reflects the outcome: `0` if the build passed (unchanged or auto-approved), non-zero if it needs review, failed, or timed out.

### Per-story overrides

Set `parameters.ovr` on a story to override the config for that story only:

```tsx
// Button.stories.tsx
export const Primary: Story = {
  parameters: {
    ovr: {
      viewports: ["mobile", { width: 1440 }],
      diff: { threshold: 0.02, highlight: "smart" },
    },
  },
};
```

| Field | Type | Description |
|-------|------|-------------|
| `viewports` | `(string \| { browser?, width, height? })[]` | Replaces (not merges with) the config's default viewport list for this story only. String entries reference a `name` from `ovr.config.ts`; object entries define a one-off viewport inline |
| `diff.threshold` | `number`, `[0, 1]` | Replaces the config's `diff.threshold` for this story only. A value outside this range is ignored |
| `diff.highlight` | `"exact" \| "smart"` | Replaces the config's `diff.highlight` for this story only |
| `diffThreshold` | `number` | Deprecated. Use `diff.threshold` |
| `waitForTimeout` | `number` | Replaces the config's `waitForTimeout` for this story only. Set `0` to opt a story out of a config-wide wait |
| `skip` | `boolean` | Skips this story; it is listed on the build as skipped, never captured or diffed |

## CI example

```yaml
- name: Build Storybook
  run: pnpm build-storybook

- name: Snapshot with OVR
  env:
    OVR_API_KEY: ${{ secrets.OVR_API_KEY }}
  run: |
    npx @open-visual-regression/cli upload storybook \
      --dir storybook-static \
      --server-url https://ovr.example.com \
      --branch "${{ github.head_ref || github.ref_name }}" \
      --commit "${{ github.event.pull_request.head.sha || github.sha }}" \
      --pull-request "${{ github.event.pull_request.number }}" \
      --base-branch "${{ github.base_ref }}" \
      --name "$(git log -1 --pretty=%s)" \
      --author "$(git log -1 --pretty=%an)"
```

See [`.github/workflows/ci.yml`](https://github.com/open-visual-regression/open-visual-regression/blob/main/.github/workflows/ci.yml) in this repo for the full workflow this is adapted from.

## License

[Elastic License 2.0](https://github.com/open-visual-regression/open-visual-regression/blob/main/LICENSE). Full docs at [docs.openvisualregression.com](https://docs.openvisualregression.com).
