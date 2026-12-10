# @ovr/storybook-compat

Knows the shape of a Storybook static build: which versions we support, how to
detect a build's version, and how to read its story list.

## Supported versions

The minimum is **Storybook 8.5** (`MINIMUM_STORYBOOK_VERSION` in
`src/version.ts`). Older builds are rejected at ingest — by the CLI before
upload, and by the worker before it starts capturing. The capture path relies on
preview behaviour older Storybooks lack, so lowering the floor takes more than
editing the constant.

## Fixtures

Each fixture is named `<builder>-v<major>`, pins one major of one builder, and
installs independently of the repo workspace: `vite-v8` to `vite-v11`,
`webpack-v8` to `webpack-v11` and `rsbuild-v8` to `rsbuild-v11`. `vite-v8` and
`webpack-v8` pin 8.5.x, so the floor we advertise is the one exercised.
`rsbuild-v8` pins 8.6.x, the oldest `storybook-builder-rsbuild` builds with.
`rsbuild-v10` pins `storybook-builder-rsbuild` 3.3 or newer, which rewrites its
stats, and `rsbuild-v11` pins 4.x on Rsbuild 2; the older majors cover the stats
Rspack writes itself. The v11 fixtures pin `typescript@^6`, because Storybook 11
docgen can't use TypeScript 7. All of them share the stories in `fixtures/stories`, which import
CSS, a shared module and a lazy component, plus an MDX page. Every fixture must
read the same graph of those files from its stats, whatever its builder.

The builds are not committed:

```sh
pnpm --filter @ovr/storybook-compat fixtures:build          # skips ones already built
pnpm --filter @ovr/storybook-compat fixtures:build --force  # rebuild
pnpm --filter @ovr/storybook-compat fixtures:clean
```

## Running the suite

`pnpm test`, once the fixtures are built. Specs live here and in `@ovr/capture`
(`src/__tests__/storybookVersions.integration.test.ts`). Both skip when the
fixtures are missing — set `OVR_REQUIRE_STORYBOOK_FIXTURES=1`, as CI does, to
make that a failure instead.

## Adding a major

1. Copy the newest fixture of each builder to `fixtures/<builder>-v<major>`
   without its `pnpm-lock.yaml` and pin the new version.
2. `pnpm --dir packages/storybook-compat/fixtures/<builder>-v<major> install`
   to write the lockfile, and commit it. Builds install `--frozen-lockfile`.
3. Add the major to `STORYBOOK_FIXTURES` in `src/fixtures.ts`.
4. `pnpm --filter @ovr/storybook-compat fixtures:build`, then `pnpm test`.

## Adding a builder

1. Add `fixtures/<builder>-v<major>` for every supported major, following the
   fixtures of an existing builder.
2. Add the builder to `StorybookBuilder` and `STORYBOOK_FIXTURES` in
   `src/fixtures.ts`.
3. If its stats need one, add a reader next to `src/webpackStats.ts` and pick
   it in `readModuleGraph`.
4. `pnpm --filter @ovr/storybook-compat fixtures:build`, then `pnpm test`.
   Every fixture must read the same project graph.

## Affected stories

`findAffectedStories` (`src/affectedStories.ts`) maps changed files to the
stories they can affect. It walks the module graph that `readModuleGraph`
(`src/moduleGraph.ts`) reads from `storybook build --stats-json`, with one
reader per stats format: `src/viteStats.ts`, and `src/webpackStats.ts` for
Webpack and Rspack. When it cannot tell, it returns every story.
