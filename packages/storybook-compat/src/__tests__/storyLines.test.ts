import { expect, it } from "vitest";

import { getStoryLines } from "../storyLines";

const SOURCE = `import { Button } from "./Button";

export default { component: Button };

export const KitchenSink: Story = {};

const Large: Story = {};

export { Large as SizeXL2 };
`;

it("finds the line each story is exported on", () => {
  const lines = getStoryLines({
    file: "Button.stories.tsx",
    source: SOURCE,
    storyIds: ["button--kitchen-sink", "button--size-xl-2"],
  });

  expect(lines).toEqual(
    new Map([
      ["button--kitchen-sink", 5],
      ["button--size-xl-2", 9],
    ]),
  );
});

it("leaves out a story the file doesn't export by name", () => {
  const lines = getStoryLines({
    file: "Button.stories.tsx",
    source: `export * from "./shared";`,
    storyIds: ["button--default"],
  });

  expect(lines).toEqual(new Map());
});

it("leaves out every story in a file it can't parse", () => {
  const lines = getStoryLines({
    file: "Button.stories.svelte",
    source: `<script module>const { Story } = defineMeta({});</script>\n<Story name="Default" />`,
    storyIds: ["button--default"],
  });

  expect(lines).toEqual(new Map());
});
