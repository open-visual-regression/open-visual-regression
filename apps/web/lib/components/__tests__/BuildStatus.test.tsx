import { type BuildStatus } from "@ovr/api/contracts/builds";

import { describe, expect, it, render, screen } from "@/test-utils";

import { BuildStatusBadge } from "../BuildStatus";

const cases: [BuildStatus, string][] = [
  ["queued", "queued"],
  ["processing", "processing"],
  ["needs_review", "needs review"],
  ["unchanged", "unchanged"],
  ["auto_approved", "auto approved"],
  ["approved", "approved"],
  ["rejected", "rejected"],
  ["error", "error"],
];

describe("BuildStatusBadge", () => {
  cases.forEach(([status, label]) => {
    it(`should label the ${status} status as "${label}"`, () => {
      render(<BuildStatusBadge status={status} buildType="storybook" />);

      expect(screen.getByText(label)).toBeVisible();
    });
  });

  it("should label an unchanged Playwright build as passed", () => {
    render(<BuildStatusBadge status="unchanged" buildType="playwright" />);

    expect(screen.getByText("passed")).toBeVisible();
  });
});
