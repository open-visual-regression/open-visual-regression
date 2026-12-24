"use server";

import { dbClient } from "@ovr/db/client";

import { authenticatedMiddleware } from "./middleware";
import { os } from "./os";

const DAY_MS = 24 * 60 * 60 * 1000;

export const getPastDay = os.stats.getPastDay
  .use(authenticatedMiddleware)
  .handler(async ({ context }) => {
    const scope = {
      organizationId: context.organizationId,
      since: new Date(Date.now() - DAY_MS).toISOString(),
    };

    const [buildCount, snapshotCount] = await Promise.all([
      dbClient.builds.countCreatedSince(scope),
      dbClient.snapshots.countProcessedSince(scope),
    ]);

    return { buildCount, snapshotCount };
  })
  .actionable();
