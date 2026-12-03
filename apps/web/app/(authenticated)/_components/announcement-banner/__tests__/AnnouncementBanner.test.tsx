import { describe, expect, it, render, screen } from "@/test-utils";

import { AnnouncementBanner } from "../AnnouncementBanner";

const renderBanner = (message: string, enabled = true) =>
  render(<AnnouncementBanner banner={{ enabled, message }} />);

describe("AnnouncementBanner", () => {
  it("should show a link in the middle of the message that opens in a new tab", () => {
    renderBanner(
      "Visual review moves to [#ui-reviews](https://acme.slack.com/archives/C0123) on Monday.",
    );

    expect(screen.getByRole("status")).toHaveTextContent(
      "Visual review moves to #ui-reviews on Monday.",
    );
    const link = screen.getByRole("link", { name: "#ui-reviews" });
    expect(link).toHaveAttribute("href", "https://acme.slack.com/archives/C0123");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("should show several links", () => {
    renderBanner(
      "See [status](https://status.example.com) or ask in [#ops](https://acme.slack.com/archives/C1).",
    );

    expect(screen.getAllByRole("link")).toHaveLength(2);
  });

  it("should show a link that isn't http or https as plain text", () => {
    renderBanner("Read [the notes](javascript:alert(1)) first.");

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Read the notes first.");
  });

  it("should show other formatting as plain text and drop raw html", () => {
    renderBanner("# **Heads up**: <img src=x onerror=alert(1)>maintenance _tonight_");

    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Heads up: maintenance tonight");
    expect(status.querySelector("img, strong, em, h1")).toBeNull();
  });

  it("should render nothing when the banner is switched off", () => {
    const { container } = renderBanner("Upgrade complete.", false);

    expect(container).toBeEmptyDOMElement();
  });

  it("should render nothing when the message is blank", () => {
    const { container } = renderBanner("  ");

    expect(container).toBeEmptyDOMElement();
  });
});
