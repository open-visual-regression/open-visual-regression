import { dbClient } from "../client";
import { describe, expect, test } from "./fixtures";

const SINCE = "2026-01-01";

describe("dailyCaptureDurations", () => {
  describe("addCounts", () => {
    test("should add up builds that finish at the same time", async ({ organization }) => {
      const counts = [100, 200, 300, 400].map((durationMs) => ({ durationMs, count: 1 }));

      await Promise.all(
        Array.from({ length: 20 }, (_, index) =>
          dbClient.dailyCaptureDurations.addCounts({
            organizationId: organization.id,
            day: SINCE,
            counts: index % 2 === 0 ? counts : [...counts].reverse(),
          }),
        ),
      );
      await dbClient.dailyCaptureDurations.addCounts({
        organizationId: organization.id,
        day: SINCE,
        counts: [
          { durationMs: 400, count: -20 },
          { durationMs: 300, count: -20 },
        ],
      });

      expect(
        await dbClient.dailyCaptureDurations.findPercentiles({
          organizationId: organization.id,
          since: SINCE,
        }),
      ).toEqual(
        expect.arrayContaining([
          { day: SINCE, p50: 100, p90: 200, p99: 200 },
          { day: null, p50: 100, p90: 200, p99: 200 },
        ]),
      );
    });
  });
});
