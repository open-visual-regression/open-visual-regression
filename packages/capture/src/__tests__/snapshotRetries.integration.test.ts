import { vi } from "vitest";

import { dbClient } from "@ovr/db/client";
import { storage } from "@ovr/storage";

import { retryBuildGroup } from "../snapshotRetries";
import { describe, expect, iframeWithHangingStory, test } from "./fixtures";

vi.mock("../lib/captureTimeouts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/captureTimeouts")>();
  return { ...actual, SNAPSHOT_CAPTURE_TIMEOUT_MS: 5_000 };
});

describe("retryBuildGroup", () => {
  test("should replace a flaked image with one that matches the baseline", async ({
    photoPage,
    snapshotWithRetry,
  }) => {
    const { build, snapshot, retryId } = await snapshotWithRetry(photoPage([400, null, 400]));

    await retryBuildGroup(build.id, snapshot.browser, [retryId]);

    expect(await dbClient.diffs.findBySnapshot(snapshot.id)).toMatchObject({
      reviewStatus: "unchanged",
      diffPercent: 0,
      diffImagePath: null,
    });
    const baseline = await dbClient.snapshots.findById(
      (await dbClient.snapshots.findById(snapshot.id))!.baselineSnapshotId!,
    );
    expect(await dbClient.snapshots.findById(snapshot.id)).toMatchObject({
      imageHash: baseline!.imageHash,
    });
  });

  test("should leave a change to review when the retry shows it too", async ({
    photoPage,
    snapshotWithRetry,
  }) => {
    const { build, snapshot, diff, retryId } = await snapshotWithRetry(photoPage([400, 200]));

    await retryBuildGroup(build.id, snapshot.browser, [retryId]);

    expect(await dbClient.snapshotRetries.findBySnapshot(snapshot.id)).toMatchObject({
      result: "reproduced",
    });
    expect(await dbClient.diffs.findBySnapshot(snapshot.id)).toEqual(diff);
  });

  test("should leave a change to review when only one of two retries matches the baseline", async ({
    photoPage,
    snapshotWithRetry,
  }) => {
    const { build, snapshot, diff, retryId } = await snapshotWithRetry(
      photoPage([null, 400, null, 400]),
    );

    await retryBuildGroup(build.id, snapshot.browser, [retryId]);

    expect(await dbClient.diffs.findBySnapshot(snapshot.id)).toEqual(diff);
  });

  test("should leave a snapshot to review when it looks different every time", async ({
    photoPage,
    snapshotWithRetry,
  }) => {
    const { build, snapshot, diff, retryId } = await snapshotWithRetry(photoPage([400, 300, 200]));

    await retryBuildGroup(build.id, snapshot.browser, [retryId]);

    expect(await dbClient.diffs.findBySnapshot(snapshot.id)).toEqual(diff);
  });

  test("should leave a small change to review when its retry is close to both images", async ({
    photoPage,
    snapshotWithRetry,
  }) => {
    const { build, snapshot, diff, retryId } = await snapshotWithRetry(photoPage([100, 103, 102]));

    await retryBuildGroup(build.id, snapshot.browser, [retryId]);

    expect(diff.reviewStatus).toBe("needs_review");
    expect(await dbClient.diffs.findBySnapshot(snapshot.id)).toEqual(diff);
  });

  test("should leave nothing to review when only the baseline had flaked", async ({
    photoPage,
    snapshotWithRetry,
    comparedSnapshot,
  }) => {
    const page = photoPage([400, null, 400]);
    const main = await snapshotWithRetry(page, "main");
    const { build, snapshot, diff } = await comparedSnapshot("feature/test", page);
    await dbClient.snapshotRetries.createMany({ values: [{ snapshotId: snapshot.id }] });
    const retry = await dbClient.snapshotRetries.findBySnapshot(snapshot.id);

    await retryBuildGroup(main.build.id, snapshot.browser, [main.retryId]);
    await retryBuildGroup(build.id, snapshot.browser, [retry!.id]);

    expect(diff.reviewStatus).toBe("needs_review");
    expect(await dbClient.diffs.findBySnapshot(snapshot.id)).toMatchObject({
      reviewStatus: "unchanged",
      diffPercent: 0,
    });
  });

  test("should keep the image someone votes on during the retry", async ({
    photoPage,
    snapshotWithRetry,
    user,
  }) => {
    const { build, snapshot, diff, retryId } = await snapshotWithRetry(photoPage([400, null, 400]));
    await dbClient.diffReviews.upsertVote({
      diffId: diff.id,
      reviewerId: user.id,
      vote: "approve",
    });

    await retryBuildGroup(build.id, snapshot.browser, [retryId]);

    expect(await dbClient.snapshots.findById(snapshot.id)).toMatchObject({
      imagePath: snapshot.imagePath,
    });
  });

  test("should get to the rest of the group on the next attempt after a page hangs", async ({
    snapshotWithRetry,
    captureConfiguration,
  }) => {
    const { build, snapshot, retryId } = await snapshotWithRetry(iframeWithHangingStory(false));
    const [hanging] = await dbClient.snapshots.createMany({
      values: [{ buildId: build.id, ...captureConfiguration, targetId: "story-hang" }],
    });
    await dbClient.snapshotRetries.createMany({ values: [{ snapshotId: hanging!.id }] });
    const hangingRetry = await dbClient.snapshotRetries.findBySnapshot(hanging!.id);
    const group = [hangingRetry!.id, retryId];

    await expect(retryBuildGroup(build.id, snapshot.browser, group)).rejects.toThrow("timed out");
    await retryBuildGroup(build.id, snapshot.browser, group);

    expect(await dbClient.snapshotRetries.findBySnapshot(snapshot.id)).toMatchObject({
      result: "reproduced",
    });
  }, 60_000);

  test("should leave a retry for the next attempt when the worker shuts down", async ({
    photoPage,
    snapshotWithRetry,
  }) => {
    const { build, snapshot, retryId } = await snapshotWithRetry(photoPage([400, null, 400]));
    const shutdown = new AbortController();
    vi.spyOn(storage, "uploadFile").mockImplementationOnce(async () => {
      shutdown.abort();
      throw new Error("upload interrupted");
    });

    await expect(
      retryBuildGroup(build.id, snapshot.browser, [retryId], { shutdownSignal: shutdown.signal }),
    ).rejects.toThrow("upload interrupted");

    expect(await dbClient.snapshotRetries.findUnresolved([retryId])).toHaveLength(1);
  }, 60_000);
});
