import { describe, expect, it } from "vitest";

import type { OvrStoryParameters as ResolvedStoryParameters } from "@ovr/storybook-compat/parameters";

import type { OvrStoryParameters as PublishedStoryParameters } from "../defineConfig";

type Declared<T> = { [K in keyof Required<T>]: true };

const publishedParameters: Declared<PublishedStoryParameters> = {
  viewports: true,
  diff: true,
  diffThreshold: true,
  waitForTimeout: true,
  blockExternalRequests: true,
  screenshotStability: true,
  reducedMotion: true,
  skip: true,
};

const resolvedParameters: Declared<ResolvedStoryParameters> = {
  viewports: true,
  diff: true,
  diffThreshold: true,
  waitForTimeout: true,
  blockExternalRequests: true,
  screenshotStability: true,
  reducedMotion: true,
  skip: true,
};

describe("parameters.ovr", () => {
  it("should declare the same fields the worker resolves from a bundle", () => {
    expect(Object.keys(publishedParameters).sort()).toEqual(Object.keys(resolvedParameters).sort());
  });

  it("should type a story the worker can resolve", () => {
    const parameters = {
      viewports: ["mobile", { browser: "webkit", width: 1440 }],
      diff: { threshold: 0.02, highlight: "smart" },
      waitForTimeout: 2000,
      blockExternalRequests: { allow: ["images.example.com"] },
      screenshotStability: "off",
      reducedMotion: true,
      skip: false,
    } satisfies PublishedStoryParameters satisfies ResolvedStoryParameters;

    expect(parameters.viewports).toHaveLength(2);
  });
});
