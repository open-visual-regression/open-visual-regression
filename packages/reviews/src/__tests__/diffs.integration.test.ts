import assert from "node:assert";

import { v7 as uuidv7 } from "uuid";

import { dbClient } from "@ovr/db/client";
import { db } from "@ovr/db/db";
import { user as userTable } from "@ovr/db/schema";

import { bulkCastVote, castVote, removeVote } from "../diffs";
import { describe, expect, test } from "./fixtures";

const createUser = async () => {
  const [created] = await db
    .insert(userTable)
    .values({
      id: uuidv7(),
      name: "Other Reviewer",
      email: `${uuidv7()}@example.com`,
      role: "reviewer",
    })
    .returning();
  return created!;
};

type SourceBuild = { projectId: string; branch: string; createdBy: string | null };

const createNewerBuild = (build: SourceBuild) =>
  dbClient.builds.create({
    projectId: build.projectId,
    branch: build.branch,
    createdBy: build.createdBy,
    commitSha: "b".repeat(40),
    artifactPath: "builds/seed/newer",
  });

describe("diffs", () => {
  describe("castVote", () => {
    test("approves a diff once requiredReviewerCount distinct approvals are cast", async ({
      mainBuild,
      captureConfiguration,
      reviewer,
    }) => {
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: mainBuild.id, ...captureConfiguration, targetId: "a" }],
      });
      const diff = await dbClient.diffs.create({
        snapshotId: snapshot!.id,
        reviewStatus: "needs_review",
      });

      const result = await castVote(diff!.id, reviewer.id, "approve");

      assert(result.status === "ok");
      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({ reviewStatus: "approved" });
    });

    test("stays needs_review until enough distinct reviewers approve", async ({
      project,
      mainBuild,
      captureConfiguration,
      reviewer,
    }) => {
      await dbClient.projects.updateProject(project.id, { requiredReviewerCount: 2 });

      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: mainBuild.id, ...captureConfiguration, targetId: "a" }],
      });
      const diff = await dbClient.diffs.create({
        snapshotId: snapshot!.id,
        reviewStatus: "needs_review",
      });

      await castVote(diff!.id, reviewer.id, "approve");
      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({
        reviewStatus: "needs_review",
      });

      const otherReviewer = await createUser();
      const result = await castVote(diff!.id, otherReviewer.id, "approve");
      assert(result.status === "ok");
      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({ reviewStatus: "approved" });
    });

    test("a single reject vetoes regardless of existing approvals", async ({
      mainBuild,
      captureConfiguration,
      reviewer,
    }) => {
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: mainBuild.id, ...captureConfiguration, targetId: "a" }],
      });
      const diff = await dbClient.diffs.create({
        snapshotId: snapshot!.id,
        reviewStatus: "needs_review",
      });

      const otherReviewer = await createUser();
      await dbClient.diffReviews.upsertVote({
        diffId: diff!.id,
        reviewerId: otherReviewer.id,
        vote: "approve",
      });

      const result = await castVote(diff!.id, reviewer.id, "reject");

      assert(result.status === "ok");
      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({ reviewStatus: "rejected" });
    });

    test("the same reviewer voting again replaces their previous vote", async ({
      mainBuild,
      captureConfiguration,
      reviewer,
    }) => {
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: mainBuild.id, ...captureConfiguration, targetId: "a" }],
      });
      const diff = await dbClient.diffs.create({
        snapshotId: snapshot!.id,
        reviewStatus: "needs_review",
      });

      await castVote(diff!.id, reviewer.id, "approve");
      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({ reviewStatus: "approved" });

      await castVote(diff!.id, reviewer.id, "reject");
      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({ reviewStatus: "rejected" });
    });

    test("returns REVIEW_NOT_REQUIRED for a diff that doesn't need review", async ({
      mainBuild,
      captureConfiguration,
      reviewer,
    }) => {
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: mainBuild.id, ...captureConfiguration, targetId: "a" }],
      });
      const diff = await dbClient.diffs.create({ snapshotId: snapshot!.id });

      const result = await castVote(diff!.id, reviewer.id, "approve");

      expect(result).toEqual({ status: "error", error: "REVIEW_NOT_REQUIRED" });
    });

    test("returns DIFF_NOT_FOUND for a missing diff id", async ({ reviewer }) => {
      const result = await castVote(crypto.randomUUID(), reviewer.id, "approve");

      expect(result).toEqual({ status: "error", error: "DIFF_NOT_FOUND" });
    });

    test("finalizes the build once the last needs_review diff is approved", async ({
      mainBuild,
      captureConfiguration,
      reviewer,
    }) => {
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: mainBuild.id, ...captureConfiguration, targetId: "a" }],
      });
      const diff = await dbClient.diffs.create({
        snapshotId: snapshot!.id,
        processingStatus: "success",
        reviewStatus: "needs_review",
      });

      await castVote(diff!.id, reviewer.id, "approve");

      expect((await dbClient.builds.findById(mainBuild.id))?.reviewStatus).toBe("approved");
    });

    test("returns NOT_LATEST_ON_BRANCH once a newer build lands on the branch", async ({
      mainBuild,
      captureConfiguration,
      reviewer,
    }) => {
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: mainBuild.id, ...captureConfiguration, targetId: "a" }],
      });
      const diff = await dbClient.diffs.create({
        snapshotId: snapshot!.id,
        reviewStatus: "needs_review",
      });
      await createNewerBuild(mainBuild);

      const result = await castVote(diff!.id, reviewer.id, "approve");

      expect(result).toEqual({ status: "error", error: "NOT_LATEST_ON_BRANCH" });
      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({
        reviewStatus: "needs_review",
      });
    });

    test.for([
      ["the snapshot errored", { status: "error" as const }, {}],
      ["the snapshot hit a render error", { hasRenderError: true }, {}],
      ["the diff failed to process", {}, { processingStatus: "error" as const }],
    ] as const)(
      "returns SNAPSHOT_FAILED when %s",
      async (
        [_description, snapshotValues, diffValues],
        { mainBuild, captureConfiguration, reviewer },
      ) => {
        const [snapshot] = await dbClient.snapshots.createMany({
          values: [
            { buildId: mainBuild.id, ...captureConfiguration, targetId: "a", ...snapshotValues },
          ],
        });
        const diff = await dbClient.diffs.create({
          snapshotId: snapshot!.id,
          reviewStatus: "needs_review",
          ...diffValues,
        });

        const result = await castVote(diff!.id, reviewer.id, "approve");

        expect(result).toEqual({ status: "error", error: "SNAPSHOT_FAILED" });
      },
    );
  });

  describe("removeVote", () => {
    test("reverts to needs_review once the only reject is removed", async ({
      mainBuild,
      captureConfiguration,
      reviewer,
    }) => {
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: mainBuild.id, ...captureConfiguration, targetId: "a" }],
      });
      const diff = await dbClient.diffs.create({
        snapshotId: snapshot!.id,
        reviewStatus: "needs_review",
      });

      await castVote(diff!.id, reviewer.id, "reject");
      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({ reviewStatus: "rejected" });

      const result = await removeVote({
        diffId: diff!.id,
        requesterId: reviewer.id,
      });

      assert(result.status === "ok");
      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({
        reviewStatus: "needs_review",
      });
    });

    test("reverts to approved when enough other approvals already exist", async ({
      project,
      mainBuild,
      captureConfiguration,
      reviewer,
    }) => {
      await dbClient.projects.updateProject(project.id, { requiredReviewerCount: 1 });

      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: mainBuild.id, ...captureConfiguration, targetId: "a" }],
      });
      const diff = await dbClient.diffs.create({
        snapshotId: snapshot!.id,
        reviewStatus: "needs_review",
      });

      const otherReviewer = await createUser();
      await dbClient.diffReviews.upsertVote({
        diffId: diff!.id,
        reviewerId: otherReviewer.id,
        vote: "approve",
      });
      await castVote(diff!.id, reviewer.id, "reject");
      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({ reviewStatus: "rejected" });

      await removeVote({ diffId: diff!.id, requesterId: reviewer.id });

      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({ reviewStatus: "approved" });
    });

    test("reverts to needs_review when an admin removes another reviewer's vote", async ({
      mainBuild,
      captureConfiguration,
      reviewer,
    }) => {
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: mainBuild.id, ...captureConfiguration, targetId: "a" }],
      });
      const diff = await dbClient.diffs.create({
        snapshotId: snapshot!.id,
        reviewStatus: "needs_review",
      });

      await castVote(diff!.id, reviewer.id, "reject");
      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({ reviewStatus: "rejected" });

      const admin = await createUser();
      const result = await removeVote({
        diffId: diff!.id,
        requesterId: admin.id,
        requesterRole: "admin",
        targetReviewerId: reviewer.id,
      });

      assert(result.status === "ok");
      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({
        reviewStatus: "needs_review",
      });
    });

    test("returns FORBIDDEN when a non-admin tries to remove another reviewer's vote", async ({
      mainBuild,
      captureConfiguration,
      reviewer,
    }) => {
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: mainBuild.id, ...captureConfiguration, targetId: "a" }],
      });
      const diff = await dbClient.diffs.create({
        snapshotId: snapshot!.id,
        reviewStatus: "needs_review",
      });

      const otherReviewer = await createUser();
      await castVote(diff!.id, otherReviewer.id, "approve");

      const result = await removeVote({
        diffId: diff!.id,
        requesterId: reviewer.id,
        targetReviewerId: otherReviewer.id,
      });

      assert(result.status === "error");
      expect(result.error).toBe("FORBIDDEN");
      expect(await dbClient.diffReviews.findByDiff(diff!.id)).toHaveLength(1);
    });

    test("returns NOT_LATEST_ON_BRANCH once a newer build lands on the branch", async ({
      mainBuild,
      captureConfiguration,
      reviewer,
    }) => {
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: mainBuild.id, ...captureConfiguration, targetId: "a" }],
      });
      const diff = await dbClient.diffs.create({
        snapshotId: snapshot!.id,
        reviewStatus: "rejected",
      });
      await dbClient.diffReviews.upsertVote({
        diffId: diff!.id,
        reviewerId: reviewer.id,
        vote: "reject",
      });
      await createNewerBuild(mainBuild);

      const result = await removeVote({ diffId: diff!.id, requesterId: reviewer.id });

      expect(result).toEqual({ status: "error", error: "NOT_LATEST_ON_BRANCH" });
      expect(await dbClient.diffReviews.findByDiff(diff!.id)).toHaveLength(1);
    });
  });

  describe("bulkCastVote", () => {
    test("casts the vote across every reviewable diff, leaving auto-resolved diffs untouched", async ({
      mainBuild,
      captureConfiguration,
      reviewer,
    }) => {
      await dbClient.builds.updateProcessingStatus(mainBuild.id, "success");
      const [snapshotA, snapshotB, snapshotC] = await dbClient.snapshots.createMany({
        values: [
          { buildId: mainBuild.id, ...captureConfiguration, targetId: "a" },
          { buildId: mainBuild.id, ...captureConfiguration, targetId: "b" },
          { buildId: mainBuild.id, ...captureConfiguration, targetId: "c" },
        ],
      });
      const awaitingDiff = await dbClient.diffs.create({
        snapshotId: snapshotA!.id,
        reviewStatus: "needs_review",
      });
      const approvedDiff = await dbClient.diffs.create({
        snapshotId: snapshotB!.id,
        reviewStatus: "approved",
      });
      const autoApprovedDiff = await dbClient.diffs.create({
        snapshotId: snapshotC!.id,
        reviewStatus: "auto_approved",
      });

      await bulkCastVote(mainBuild.id, reviewer.id, "approve");

      expect(await dbClient.diffs.findById(awaitingDiff!.id)).toMatchObject({
        reviewStatus: "approved",
      });
      expect(await dbClient.diffs.findById(approvedDiff!.id)).toMatchObject({
        reviewStatus: "approved",
      });
      expect(await dbClient.diffs.findById(autoApprovedDiff!.id)).toMatchObject({
        reviewStatus: "auto_approved",
      });
    });

    test("overrides already-decided diffs with the new vote", async ({
      mainBuild,
      captureConfiguration,
      reviewer,
    }) => {
      await dbClient.builds.updateProcessingStatus(mainBuild.id, "success");
      const [snapshotA, snapshotB] = await dbClient.snapshots.createMany({
        values: [
          { buildId: mainBuild.id, ...captureConfiguration, targetId: "a" },
          { buildId: mainBuild.id, ...captureConfiguration, targetId: "b" },
        ],
      });
      const approvedDiff = await dbClient.diffs.create({
        snapshotId: snapshotA!.id,
        reviewStatus: "approved",
      });
      const rejectedDiff = await dbClient.diffs.create({
        snapshotId: snapshotB!.id,
        reviewStatus: "rejected",
      });

      await bulkCastVote(mainBuild.id, reviewer.id, "reject");

      expect(await dbClient.diffs.findById(approvedDiff!.id)).toMatchObject({
        reviewStatus: "rejected",
      });
      expect(await dbClient.diffs.findById(rejectedDiff!.id)).toMatchObject({
        reviewStatus: "rejected",
      });
    });

    test("finalizes the build once every needs_review diff is approved", async ({
      mainBuild,
      captureConfiguration,
      reviewer,
    }) => {
      await dbClient.builds.updateProcessingStatus(mainBuild.id, "success");
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: mainBuild.id, ...captureConfiguration, targetId: "a" }],
      });
      await dbClient.diffs.create({ snapshotId: snapshot!.id, reviewStatus: "needs_review" });

      await bulkCastVote(mainBuild.id, reviewer.id, "approve");

      expect((await dbClient.builds.findById(mainBuild.id))?.reviewStatus).toBe("approved");
    });

    test("leaves a diff at needs_review when it still needs more distinct approvals than the bulk vote provides", async ({
      project,
      mainBuild,
      captureConfiguration,
      reviewer,
    }) => {
      await dbClient.builds.updateProcessingStatus(mainBuild.id, "success");
      await dbClient.projects.updateProject(project.id, { requiredReviewerCount: 2 });

      const [snapshotA, snapshotB] = await dbClient.snapshots.createMany({
        values: [
          { buildId: mainBuild.id, ...captureConfiguration, targetId: "a" },
          { buildId: mainBuild.id, ...captureConfiguration, targetId: "b" },
        ],
      });
      const alreadyApprovedOnceDiff = await dbClient.diffs.create({
        snapshotId: snapshotA!.id,
        reviewStatus: "needs_review",
      });
      const noVotesYetDiff = await dbClient.diffs.create({
        snapshotId: snapshotB!.id,
        reviewStatus: "needs_review",
      });

      const otherReviewer = await createUser();
      await dbClient.diffReviews.upsertVote({
        diffId: alreadyApprovedOnceDiff!.id,
        reviewerId: otherReviewer.id,
        vote: "approve",
      });

      await bulkCastVote(mainBuild.id, reviewer.id, "approve");

      expect(await dbClient.diffs.findById(alreadyApprovedOnceDiff!.id)).toMatchObject({
        reviewStatus: "approved",
      });
      expect(await dbClient.diffs.findById(noVotesYetDiff!.id)).toMatchObject({
        reviewStatus: "needs_review",
      });
    });

    test.for([
      ["NOT_SETTLED", "queued"],
      ["NOT_SETTLED", "processing"],
      ["BUILD_CANCELED", "canceled"],
      ["BUILD_FAILED", "error"],
    ] as const)(
      "returns %s for a %s build without casting any votes",
      async ([error, processingStatus], { mainBuild, captureConfiguration, reviewer }) => {
        await dbClient.builds.updateProcessingStatus(mainBuild.id, processingStatus);
        const [snapshot] = await dbClient.snapshots.createMany({
          values: [{ buildId: mainBuild.id, ...captureConfiguration, targetId: "a" }],
        });
        const diff = await dbClient.diffs.create({
          snapshotId: snapshot!.id,
          reviewStatus: "needs_review",
        });

        const result = await bulkCastVote(mainBuild.id, reviewer.id, "approve");

        expect(result).toEqual({ status: "error", error });
        expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({
          reviewStatus: "needs_review",
        });
      },
    );

    test("returns NOT_LATEST_ON_BRANCH once a newer build lands on the branch", async ({
      mainBuild,
      captureConfiguration,
      reviewer,
    }) => {
      await dbClient.builds.updateProcessingStatus(mainBuild.id, "success");
      const [snapshot] = await dbClient.snapshots.createMany({
        values: [{ buildId: mainBuild.id, ...captureConfiguration, targetId: "a" }],
      });
      const diff = await dbClient.diffs.create({
        snapshotId: snapshot!.id,
        reviewStatus: "needs_review",
      });
      await createNewerBuild(mainBuild);

      const result = await bulkCastVote(mainBuild.id, reviewer.id, "approve");

      expect(result).toEqual({ status: "error", error: "NOT_LATEST_ON_BRANCH" });
      expect(await dbClient.diffs.findById(diff!.id)).toMatchObject({
        reviewStatus: "needs_review",
      });
    });
  });

  describe("vote metrics", () => {
    test("counts single approve and reject votes, but not refused ones", async ({
      mainBuild,
      captureConfiguration,
      reviewer,
      metrics,
    }) => {
      const [snapshotA, snapshotB] = await dbClient.snapshots.createMany({
        values: [
          { buildId: mainBuild.id, ...captureConfiguration, targetId: "a" },
          { buildId: mainBuild.id, ...captureConfiguration, targetId: "b" },
        ],
      });
      const diffA = await dbClient.diffs.create({
        snapshotId: snapshotA!.id,
        reviewStatus: "needs_review",
      });
      const diffB = await dbClient.diffs.create({
        snapshotId: snapshotB!.id,
        reviewStatus: "needs_review",
      });

      await castVote(diffA!.id, reviewer.id, "approve");
      await castVote(diffB!.id, reviewer.id, "reject");
      const refused = await castVote(crypto.randomUUID(), reviewer.id, "approve");

      expect(refused).toEqual({ status: "error", error: "DIFF_NOT_FOUND" });
      const body = await metrics.scrape();
      expect(body).toContain('ovr_review_votes_total{vote="approve",scope="single"} 1');
      expect(body).toContain('ovr_review_votes_total{vote="reject",scope="single"} 1');
    });

    test("counts a bulk vote once for each diff it reviewed", async ({
      mainBuild,
      captureConfiguration,
      reviewer,
      metrics,
    }) => {
      await dbClient.builds.updateProcessingStatus(mainBuild.id, "success");
      const snapshots = await dbClient.snapshots.createMany({
        values: ["a", "b", "c"].map((targetId) => ({
          buildId: mainBuild.id,
          ...captureConfiguration,
          targetId,
        })),
      });
      for (const [index, snapshot] of snapshots.entries()) {
        await dbClient.diffs.create({
          snapshotId: snapshot.id,
          // Auto-approved diffs aren't reviewed, so they aren't counted.
          reviewStatus: index === 2 ? "auto_approved" : "needs_review",
        });
      }

      await bulkCastVote(mainBuild.id, reviewer.id, "reject");

      expect(await metrics.scrape()).toContain(
        'ovr_review_votes_total{vote="reject",scope="bulk"} 2',
      );
    });
  });
});
