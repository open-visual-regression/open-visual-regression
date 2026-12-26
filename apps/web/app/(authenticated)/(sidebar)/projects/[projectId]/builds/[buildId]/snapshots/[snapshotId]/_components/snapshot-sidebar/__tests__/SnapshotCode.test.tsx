import { describe, expect, it, render, screen, within } from "@/test-utils";

import { SnapshotCode, type SnapshotCodeProps } from "../SnapshotCode";

const FILE_URL = "https://github.com/acme/web/blob/main/src/Button.stories.tsx#L3";

const CODE: SnapshotCodeProps["code"] = {
  file: "src/Button.stories.tsx",
  line: 3,
  content: `import { Button } from "./Button";\n\nexport const Default = {};\n`,
  tokens: null,
};

describe("SnapshotCode", () => {
  it("should render a message when there is no code", () => {
    render(<SnapshotCode code={null} fileUrl={FILE_URL} />);

    expect(screen.getByText("no code to show")).toBeVisible();
  });

  it("should render the file with the story's line highlighted", () => {
    render(<SnapshotCode code={CODE} fileUrl={null} />);

    const highlightedLine = screen.getByText("export const Default = {};").parentElement!;

    expect(screen.getByText("Button.stories.tsx")).toBeVisible();
    expect(screen.getByText("3 lines")).toBeVisible();
    expect(highlightedLine).toHaveAttribute("aria-current", "true");
    expect(within(highlightedLine).getByText("3")).toBeVisible();
  });

  it("should render a line from its tokens", () => {
    render(
      <SnapshotCode
        code={{
          file: "src/Button.stories.tsx",
          line: null,
          content: "export const",
          tokens: [
            [
              { content: "export", tone: "keyword" },
              { content: " const", tone: "keyword" },
            ],
          ],
        }}
        fileUrl={null}
      />,
    );

    expect(screen.getByText("export")).toBeVisible();
    expect(screen.getByText("const")).toBeVisible();
  });

  it("should link the file name to the file", () => {
    render(<SnapshotCode code={CODE} fileUrl={FILE_URL} />);

    expect(screen.getByText("Button.stories.tsx").closest("a")).toHaveAttribute("href", FILE_URL);
  });
});
