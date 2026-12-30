import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import {
  mapBuildStatus,
  mapCommitStatus,
  send,
  WAITING_FOR_BUILDS,
  worstStatus,
} from "../publisher";
import { server } from "./setup";

describe("publisher", () => {
  describe("mapBuildStatus", () => {
    it("maps in-flight processing to pending", () => {
      expect(
        mapBuildStatus({ processingStatus: "processing", reviewStatus: "not_required" }).state,
      ).toBe("pending");
    });

    it("maps a processing error to error", () => {
      expect(
        mapBuildStatus({ processingStatus: "error", reviewStatus: "not_required" }).state,
      ).toBe("error");
    });

    it("maps needs_review to pending", () => {
      expect(
        mapBuildStatus({ processingStatus: "success", reviewStatus: "needs_review" }).state,
      ).toBe("pending");
    });

    it("describes auto_approved and unchanged builds the same way", () => {
      expect(
        mapBuildStatus({ processingStatus: "success", reviewStatus: "auto_approved" }),
      ).toEqual(mapBuildStatus({ processingStatus: "success", reviewStatus: "unchanged" }));
    });

    it("says when a stacked build was compared with the main branch", () => {
      expect(
        mapBuildStatus({
          processingStatus: "success",
          reviewStatus: "needs_review",
          fallbackReason: "build_failed",
        }),
      ).toEqual({
        state: "pending",
        description: "changes need review, compared with the main branch",
      });
    });

    it("maps a canceled build to skipped", () => {
      expect(
        mapBuildStatus({ processingStatus: "canceled", reviewStatus: "not_required" }),
      ).toEqual({ state: "skipped", description: "build canceled" });
    });

    it("maps approved/auto_approved/unchanged to success", () => {
      expect(mapBuildStatus({ processingStatus: "success", reviewStatus: "approved" }).state).toBe(
        "success",
      );
      expect(
        mapBuildStatus({ processingStatus: "success", reviewStatus: "auto_approved" }).state,
      ).toBe("success");
      expect(mapBuildStatus({ processingStatus: "success", reviewStatus: "unchanged" }).state).toBe(
        "success",
      );
    });
  });

  const request = { url: "https://api.example.com/status", headers: {}, body: {} };

  describe("mapCommitStatus", () => {
    const passed = { processingStatus: "success", reviewStatus: "unchanged" } as const;
    const approved = { processingStatus: "success", reviewStatus: "approved" } as const;
    const needsReview = { processingStatus: "success", reviewStatus: "needs_review" } as const;
    const processing = { processingStatus: "processing", reviewStatus: "not_required" } as const;
    const rejected = { processingStatus: "success", reviewStatus: "rejected" } as const;
    const failed = { processingStatus: "error", reviewStatus: "not_required" } as const;
    const canceled = { processingStatus: "canceled", reviewStatus: "not_required" } as const;
    const skipped = { state: "skipped", description: "build canceled" };

    it("keeps waiting while the commit isn't finalized, even when every build passed", () => {
      expect(mapCommitStatus({ finalized: false, builds: [passed, approved] })).toEqual(
        WAITING_FOR_BUILDS,
      );
    });

    it("keeps waiting for a finalized commit with no builds yet", () => {
      expect(mapCommitStatus({ finalized: true, builds: [] })).toEqual(WAITING_FOR_BUILDS);
    });

    it("passes once the commit is finalized and every build passed", () => {
      expect(mapCommitStatus({ finalized: true, builds: [passed, approved] })).toEqual({
        state: "success",
        description: "changes approved",
      });
    });

    it("stays pending while any build needs review", () => {
      expect(mapCommitStatus({ finalized: true, builds: [passed, needsReview] })).toEqual({
        state: "pending",
        description: "changes need review",
      });
    });

    it("keeps analyzing while any build is processing, whatever the others show", () => {
      expect(
        mapCommitStatus({ finalized: true, builds: [failed, rejected, needsReview, processing] }),
      ).toEqual({ state: "pending", description: "analyzing changes" });
    });

    it("fails before the commit is finalized when a build is rejected", () => {
      expect(mapCommitStatus({ finalized: false, builds: [passed, rejected] })).toEqual({
        state: "failure",
        description: "changes rejected",
      });
    });

    it("shows a canceled build over builds that passed", () => {
      expect(mapCommitStatus({ finalized: true, builds: [passed, canceled, approved] })).toEqual(
        skipped,
      );
    });

    it("shows a build that needs review or was rejected over a canceled one", () => {
      expect(mapCommitStatus({ finalized: true, builds: [canceled, needsReview] })).toEqual({
        state: "pending",
        description: "changes need review",
      });
      expect(mapCommitStatus({ finalized: true, builds: [canceled, rejected] })).toEqual({
        state: "failure",
        description: "changes rejected",
      });
    });

    it("keeps waiting while the commit isn't finalized, even when a build was canceled", () => {
      expect(mapCommitStatus({ finalized: false, builds: [passed, canceled] })).toEqual(
        WAITING_FOR_BUILDS,
      );
    });

    it("shows a build that failed to process over everything else", () => {
      expect(mapCommitStatus({ finalized: true, builds: [rejected, failed, needsReview] })).toEqual(
        {
          state: "error",
          description: "build failed to process",
        },
      );
    });
  });

  describe("worstStatus", () => {
    it("should rank by state before description", () => {
      expect(
        worstStatus([
          { state: "pending", description: "changes need review" },
          { state: "failure", description: "a description it doesn't know" },
        ]),
      ).toEqual({ state: "failure", description: "a description it doesn't know" });
    });

    it("should rank a description it doesn't know after the ones it does in the same state", () => {
      expect(
        worstStatus([
          { state: "pending", description: "a description it doesn't know" },
          { state: "pending", description: "changes need review" },
        ]),
      ).toEqual({ state: "pending", description: "changes need review" });
    });
  });

  describe("send", () => {
    it("returns ok on a 2xx response", async () => {
      server.use(http.post(request.url, () => new HttpResponse(null, { status: 201 })));
      const result = await send(request);
      expect(result).toEqual({ outcome: "ok", httpStatus: 201, retryable: false });
    });

    it("treats a 401 as a terminal error", async () => {
      server.use(http.post(request.url, () => new HttpResponse(null, { status: 401 })));
      const result = await send(request);
      expect(result.outcome).toBe("error");
      expect(result.retryable).toBe(false);
    });

    it("treats a 500 as retryable", async () => {
      server.use(http.post(request.url, () => new HttpResponse(null, { status: 500 })));
      const result = await send(request);
      expect(result.retryable).toBe(true);
    });

    it("treats a network failure as retryable", async () => {
      server.use(http.post(request.url, () => HttpResponse.error()));
      const result = await send(request);
      expect(result).toMatchObject({ outcome: "error", retryable: true });
    });
  });
});
