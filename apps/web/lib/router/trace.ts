"use server";

import { Readable } from "node:stream";

import { ORPCError } from "@orpc/client";

import { storage } from "@ovr/storage";

import { authenticatedMiddleware, organizationSnapshotMiddleware } from "./middleware";
import { os } from "./os";

export const getTrace = os.trace.getTrace
  .use(authenticatedMiddleware)
  .use(organizationSnapshotMiddleware)
  .handler(async ({ context }) => {
    const { tracePath } = context.snapshot;

    if (!tracePath) {
      throw new ORPCError("NOT_FOUND");
    }

    return {
      status: 200 as const,
      headers: {
        "content-type": "application/zip",
        "cache-control": "private, max-age=31536000, immutable",
      },
      body: Readable.toWeb(await storage.getFileStream(tracePath)) as ReadableStream,
    };
  })
  .actionable();
