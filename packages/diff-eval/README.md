# @ovr/diff-eval

Measures how well each of OVR's diff engines marks what changed, on real stories, without hand-labelling.

For every story in the given Storybooks, at each width, it:

1. captures the story twice and skips it if the two captures differ,
2. applies one seeded random change to a visible element in the page: padding, margin, size, font size, color, background, text, a copied or removed element, a one-pixel nudge, or a color token,
3. captures it again and works out the ground truth from the page itself: the element changed, every element whose layout-independent styles or own text changed, and every element added or removed,
4. diffs the two captures with each engine and scores the marks against the ground truth.

```sh
pnpm --filter @ovr/web build-storybook
pnpm --filter @ovr/ui build-storybook
pnpm --filter @ovr/diff-eval eval \
  --storybook ../../apps/web/storybook-static \
  --storybook ../../packages/ui/storybook-static
```

Options: `--widths 1280,375`, `--cases 2` per story and width, `--seed 1`, `--limit` stories per Storybook, `--filter` a story id pattern, `--engine elements|smart|exact` (all by default), `--concurrency 4`, `--out out` and `--worst 40`.

It prints a table per engine and change type, and writes `report.md`, `cases.json` and side-by-side images of the worst cases for the element engine to the output directory. In those images the marks are drawn as OVR draws them, and the ground truth is dotted in blue.

| Metric | Meaning |
| --- | --- |
| clean | Nothing missed, marked on both images when the element is on both, and no false marks. |
| miss | No mark touches what changed. |
| paired | Marked on both images, for changes to an element that's on both. |
| false marks | Cases with a mark that touches nothing that changed. |
| moved-only marked | Cases where a mark covers an element that only moved because of the change. |
| blank | Pixels changed, but nothing was marked. |
| coverage | Share of the changed pixels of what changed that marks cover. |
| spill | Marked area outside what changed, as a multiple of the area of what changed. |
| fragments | Marks per change on one image. |
