import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { SnapshotCode, type SnapshotCodeProps } from "../SnapshotCode";

const CODE: SnapshotCodeProps["code"] = {
  file: "src/components/__stories__/Button.stories.tsx",
  line: 7,
  content: `import type { Meta, StoryObj } from "@storybook/react-vite";

import { Button } from "../Button";

const meta: Meta<typeof Button> = { title: "Button", component: Button, tags: ["autodocs"] };
export default meta;
export const Default: StoryObj<typeof Button> = {
  args: { children: "Save" },
};
`,
  tokens: null,
};

const HIGHLIGHTED_CODE: SnapshotCodeProps["code"] = {
  file: "src/components/__stories__/Button.stories.tsx",
  line: 2,
  content: `// The size most pages use
export const Large: Story = {
  render: () => <Button size="lg" width={320} />,
};
`,
  tokens: [
    [{ content: "// The size most pages use", tone: "comment" }],
    [
      { content: "export const", tone: "keyword" },
      { content: " Large", tone: "default" },
      { content: ": ", tone: "keyword" },
      { content: "Story", tone: "constant" },
      { content: " = ", tone: "keyword" },
      { content: "{", tone: "default" },
    ],
    [
      { content: "  render", tone: "function" },
      { content: ": () ", tone: "default" },
      { content: "=>", tone: "keyword" },
      { content: " <", tone: "default" },
      { content: "Button", tone: "function" },
      { content: " size=", tone: "default" },
      { content: `"lg"`, tone: "string" },
      { content: " width={", tone: "default" },
      { content: "320", tone: "constant" },
      { content: "} />,", tone: "default" },
    ],
    [{ content: "};", tone: "default" }],
  ],
};

const meta: Meta<typeof SnapshotCode> = {
  title: "Web/SnapshotCode",
  component: SnapshotCode,
  tags: ["autodocs"],
  args: {
    code: CODE,
    fileUrl:
      "https://github.com/acme/web/blob/main/src/components/__stories__/Button.stories.tsx#L7",
  },
  decorators: [
    (Story) => (
      <div className="w-120 p-3">
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof SnapshotCode>;

export const Default: Story = {};

export const Highlighted: Story = {
  args: { code: HIGHLIGHTED_CODE },
};

export const NoGitIntegration: Story = {
  args: { fileUrl: null },
};

export const NoCode: Story = {
  args: { code: null },
};
