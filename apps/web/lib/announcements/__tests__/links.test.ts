import { describe, expect, it } from "vitest";

import { findLinkUrls, hasDisallowedLinks } from "../links";

describe("findLinkUrls", () => {
  it("should find inline, autolink and reference-style links", () => {
    expect(
      findLinkUrls(
        "Join [#ui-reviews](https://acme.slack.com/archives/C0123) or see <https://status.example.com> and [the notes][notes].\n\n[notes]: https://example.com/notes",
      ),
    ).toEqual([
      "https://acme.slack.com/archives/C0123",
      "https://status.example.com",
      "https://example.com/notes",
    ]);
  });

  it("should find nothing in plain text", () => {
    expect(findLinkUrls("Scheduled maintenance on Saturday from 18:00 UTC.")).toEqual([]);
  });
});

describe("hasDisallowedLinks", () => {
  it("should allow http and https links", () => {
    expect(hasDisallowedLinks("[a](https://example.com) and [b](http://example.com)")).toBe(false);
  });

  it.each([
    "[click](javascript:alert(1))",
    "<javascript:alert(1)>",
    "[x][y]\n\n[y]: data:text/html,hi",
    "[relative](/settings)",
    "[mail](mailto:team@example.com)",
  ])("should reject %s", (message) => {
    expect(hasDisallowedLinks(message)).toBe(true);
  });
});
