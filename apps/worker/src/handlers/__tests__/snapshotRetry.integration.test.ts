import { vi } from "vitest";

import { dbClient } from "@ovr/db/client";
import { QueueName } from "@ovr/queue";

import { describe, expect, test } from "../../__tests__/fixtures";
import * as finalize from "../finalize";
import { failed } from "../snapshotRetry";

describe("snapshotRetry", () => {
  test("should leave nothing to review when a photo fails to load once", async ({
    photoPage,
    runBuild,
  }) => {
    const page = photoPage([400, null, 400]);
    await runBuild("main", page);

    expect(await runBuild("feature", page)).toMatchObject({
      processingStatus: "success",
      reviewStatus: "unchanged",
    });
  });

  test("should leave nothing to review after a photo fails to load once on main", async ({
    photoPage,
    runBuild,
  }) => {
    const page = photoPage([400, null, 400]);
    await runBuild("main", page);
    await runBuild("main", page);

    expect(await runBuild("feature", page)).toMatchObject({ reviewStatus: "unchanged" });
  }, 60_000);

  test("should leave a change to review when retries are turned off", async ({
    comparedBuild: { build },
  }) => {
    vi.stubEnv("OVR_SNAPSHOT_RETRY_MAX_PERCENT", "0");

    await finalize.run({ data: { buildId: build.id } });

    expect(await dbClient.builds.findById(build.id)).toMatchObject({
      processingStatus: "success",
      reviewStatus: "needs_review",
    });
  });

  test("should finish a build with the results it has when its retries fail", async ({
    comparedBuild: { build, snapshot },
    openWorker,
  }) => {
    await dbClient.snapshotRetries.createMany({ values: [{ snapshotId: snapshot.id }] });
    const retry = await dbClient.snapshotRetries.findBySnapshot(snapshot.id);
    openWorker(QueueName.BUILD_FINALIZE, finalize.run);

    await failed({
      data: { buildId: build.id, browser: snapshot.browser, retryIds: [retry!.id] },
    });

    await vi.waitFor(async () =>
      expect(await dbClient.builds.findById(build.id)).toMatchObject({
        processingStatus: "success",
        reviewStatus: "needs_review",
      }),
    );
  });
});
