import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import {
  mapBuildStatus,
  mapCommitStatus,
  send,
  verify,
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
        description: "visual changes approved",
      });
    });

    it("stays pending while any build needs review", () => {
      expect(mapCommitStatus({ finalized: true, builds: [passed, needsReview] })).toEqual({
        state: "pending",
        description: "visual changes need review",
      });
    });

    it("keeps analyzing while any build is processing, whatever the others show", () => {
      expect(
        mapCommitStatus({ finalized: true, builds: [failed, rejected, needsReview, processing] }),
      ).toEqual({ state: "pending", description: "analyzing visual changes" });
    });

    it("fails before the commit is finalized when a build is rejected", () => {
      expect(mapCommitStatus({ finalized: false, builds: [passed, rejected] })).toEqual({
        state: "failure",
        description: "visual changes rejected",
      });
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
          { state: "pending", description: "visual changes need review" },
          { state: "failure", description: "a description it doesn't know" },
        ]),
      ).toEqual({ state: "failure", description: "a description it doesn't know" });
    });

    it("should rank a description it doesn't know after the ones it does in the same state", () => {
      expect(
        worstStatus([
          { state: "pending", description: "a description it doesn't know" },
          { state: "pending", description: "visual changes need review" },
        ]),
      ).toEqual({ state: "pending", description: "visual changes need review" });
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

  const verifyRequest = { url: "https://api.example.com/repos/acme/web", headers: {} };

  describe("verify", () => {
    it("is ok when the token has push access", async () => {
      server.use(
        http.get(verifyRequest.url, () => HttpResponse.json({ permissions: { push: true } })),
      );
      const result = await verify(verifyRequest);
      expect(result).toEqual({ ok: true, httpStatus: 200, error: null });
    });

    it("is not ok when the token lacks push access (e.g. a public repo read-only token)", async () => {
      server.use(
        http.get(verifyRequest.url, () => HttpResponse.json({ permissions: { push: false } })),
      );
      const result = await verify(verifyRequest);
      expect(result.ok).toBe(false);
      expect(result.httpStatus).toBe(200);
    });

    it("is not ok on a non-2xx response", async () => {
      server.use(http.get(verifyRequest.url, () => new HttpResponse(null, { status: 404 })));
      const result = await verify(verifyRequest);
      expect(result).toMatchObject({ ok: false, httpStatus: 404 });
    });

    it("reports a network failure", async () => {
      server.use(http.get(verifyRequest.url, () => HttpResponse.error()));
      const result = await verify(verifyRequest);
      expect(result).toMatchObject({ ok: false, httpStatus: null });
    });
  });
});
