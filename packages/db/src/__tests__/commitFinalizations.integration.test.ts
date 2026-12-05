import { v7 as uuidv7 } from "uuid";

import { dbClient } from "../client";
import { db } from "../db";
import { organization as organizationTable } from "../schema";
import { describe, expect, test } from "./fixtures";

const COMMIT_SHA = "c".repeat(40);

describe("commitFinalizations", () => {
  describe("find", () => {
    test("should return undefined for a commit that hasn't been finalized", async ({
      organization,
    }) => {
      expect(
        await dbClient.commitFinalizations.find({
          organizationId: organization.id,
          commitSha: COMMIT_SHA,
        }),
      ).toBeUndefined();
    });
  });

  describe("finalize", () => {
    test("should record the commit as finalized", async ({ organization }) => {
      await dbClient.commitFinalizations.finalize({
        organizationId: organization.id,
        commitSha: COMMIT_SHA,
      });

      expect(
        await dbClient.commitFinalizations.find({
          organizationId: organization.id,
          commitSha: COMMIT_SHA,
        }),
      ).toMatchObject({
        organizationId: organization.id,
        commitSha: COMMIT_SHA,
        finalizedAt: expect.any(String),
      });
    });

    test("should keep the first finalization when the commit is finalized again", async ({
      organization,
    }) => {
      const key = { organizationId: organization.id, commitSha: COMMIT_SHA };
      await dbClient.commitFinalizations.finalize(key);
      const first = await dbClient.commitFinalizations.find(key);

      await dbClient.commitFinalizations.finalize(key);

      expect(await dbClient.commitFinalizations.find(key)).toEqual(first);
    });

    test("should not finalize the commit for another organization", async ({ organization }) => {
      const [other] = await db
        .insert(organizationTable)
        .values({ id: uuidv7(), name: "Other Org", slug: uuidv7(), createdAt: new Date() })
        .returning();

      await dbClient.commitFinalizations.finalize({
        organizationId: organization.id,
        commitSha: COMMIT_SHA,
      });

      expect(
        await dbClient.commitFinalizations.find({
          organizationId: other!.id,
          commitSha: COMMIT_SHA,
        }),
      ).toBeUndefined();
    });
  });
});
