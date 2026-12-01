import { afterEach, describe, expect, test } from "vitest";

import { getTrustedIssuers } from "../trustedIssuers";

const setIssuers = (value: unknown) => {
  process.env.OVR_TRUSTED_ISSUERS = typeof value === "string" ? value : JSON.stringify(value);
};

const GITHUB = "https://token.actions.githubusercontent.com";

afterEach(() => {
  delete process.env.OVR_TRUSTED_ISSUERS;
});

describe("getTrustedIssuers", () => {
  test("trusts no issuers when unset", () => {
    expect(getTrustedIssuers()).toEqual([]);
  });

  test("fills in defaults", () => {
    setIssuers([{ issuer: GITHUB, provider: "github", claims: { repository_owner: "acme" } }]);

    expect(getTrustedIssuers()).toEqual([
      {
        issuer: GITHUB,
        provider: "github",
        claims: { repository_owner: "acme" },
        algorithms: ["RS256", "ES256"],
      },
    ]);
  });

  test("rejects invalid JSON", () => {
    setIssuers("[{");

    expect(() => getTrustedIssuers()).toThrow("OVR_TRUSTED_ISSUERS must be valid JSON");
  });

  test("requires at least one claim, so it never trusts a whole issuer", () => {
    setIssuers([{ issuer: GITHUB, claims: {} }]);

    expect(() => getTrustedIssuers()).toThrow(/OVR_TRUSTED_ISSUERS must have at least one claim/);
  });

  test("requires claims to be set", () => {
    setIssuers([{ issuer: GITHUB }]);

    expect(() => getTrustedIssuers()).toThrow(
      "OVR_TRUSTED_ISSUERS must have claims the token has to match, such as repository_owner at 0.claims",
    );
  });

  test("rejects settings it doesn't know, so a typo doesn't loosen a rule", () => {
    setIssuers([{ issuer: GITHUB, claims: { repository_owner: "acme" }, claim: { ref: "x" } }]);

    expect(() => getTrustedIssuers()).toThrow(/OVR_TRUSTED_ISSUERS/);
  });

  test("rejects an issuer that isn't a URL", () => {
    setIssuers([{ issuer: "github", claims: { repository_owner: "acme" } }]);

    expect(() => getTrustedIssuers()).toThrow("OVR_TRUSTED_ISSUERS must be a URL at 0.issuer");
  });
});
