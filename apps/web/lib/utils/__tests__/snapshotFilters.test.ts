import { describe, expect, it } from "@/test-utils";

import {
  parseAllSnapshotsFilters,
  parseSnapshotFilters,
  withSnapshotFilters,
} from "../snapshotFilters";

describe("snapshotFilters", () => {
  describe("parseSnapshotFilters", () => {
    it("should read every filter and the sort from the search params", () => {
      expect(
        parseSnapshotFilters({
          search: "button",
          status: ["needs_review", "error"],
          browser: "chromium",
          viewport: ["desktop", "mobile"],
          flag: ["flaky", "warning"],
          project: "018f0000-0000-7000-8000-000000000001",
          sort: "duration",
          sortDirection: "desc",
        }),
      ).toEqual({
        search: "button",
        statuses: ["needs_review", "error"],
        browsers: ["chromium"],
        viewports: ["desktop", "mobile"],
        flags: ["flaky", "warning"],
        projectIds: ["018f0000-0000-7000-8000-000000000001"],
        sort: "duration",
        sortDirection: "desc",
      });
    });

    it("should return empty filters when no search params are set", () => {
      expect(parseSnapshotFilters({})).toEqual({
        search: undefined,
        statuses: [],
        browsers: [],
        viewports: [],
        flags: [],
        projectIds: [],
      });
    });

    it("should drop an unrecognised status rather than failing the page", () => {
      expect(parseSnapshotFilters({ status: "not-a-status" }).statuses).toEqual([]);
    });

    it("should drop an unrecognised flag rather than failing the page", () => {
      expect(parseSnapshotFilters({ flag: "not-a-flag" }).flags).toEqual([]);
    });

    it("should drop a project that isn't an id rather than failing the page", () => {
      expect(parseSnapshotFilters({ project: "storefront" }).projectIds).toEqual([]);
    });

    it("should drop an unrecognised sort rather than failing the page", () => {
      const { sort, sortDirection } = parseSnapshotFilters({ sort: "size", sortDirection: "up" });

      expect(sort).toBeUndefined();
      expect(sortDirection).toBeUndefined();
    });

    it("should treat an empty search as no search", () => {
      expect(parseSnapshotFilters({ search: "" }).search).toBeUndefined();
    });
  });

  describe("parseAllSnapshotsFilters", () => {
    it("should sort by name and leave out statuses", () => {
      expect(
        parseAllSnapshotsFilters({ status: "error", sort: "status", browser: "chromium" }),
      ).toEqual(expect.objectContaining({ statuses: [], sort: "name", browsers: ["chromium"] }));
    });

    it("should keep the duration sort", () => {
      expect(parseAllSnapshotsFilters({ sort: "duration" }).sort).toBe("duration");
    });
  });

  describe("withSnapshotFilters", () => {
    it("should repeat a parameter for each selected value", () => {
      expect(
        withSnapshotFilters("/builds/1", {
          search: "button",
          statuses: ["needs_review", "error"],
          browsers: ["chromium"],
          viewports: [],
          flags: ["flaky"],
        }),
      ).toBe(
        "/builds/1?search=button&status=needs_review&status=error&browser=chromium&flag=flaky",
      );
    });

    it("should leave the path untouched when nothing is filtered", () => {
      expect(
        withSnapshotFilters("/builds/1", { statuses: [], browsers: [], viewports: [], flags: [] }),
      ).toBe("/builds/1");
    });

    it("should leave the path untouched when there are no filters", () => {
      expect(withSnapshotFilters("/builds/1")).toBe("/builds/1");
    });

    it("should round-trip the filters and sort parsed from the build page's search params", () => {
      const searchParams = {
        search: "button",
        status: ["needs_review"],
        browser: "chromium",
        project: "018f0000-0000-7000-8000-000000000001",
        sort: "duration",
        sortDirection: "desc",
      };

      expect(withSnapshotFilters("/builds/1", parseSnapshotFilters(searchParams))).toBe(
        "/builds/1?search=button&status=needs_review&browser=chromium&project=018f0000-0000-7000-8000-000000000001&sort=duration&sortDirection=desc",
      );
    });
  });
});
