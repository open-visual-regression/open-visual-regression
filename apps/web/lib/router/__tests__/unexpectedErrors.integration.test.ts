import { createRouterClient } from "@orpc/server";
import { vi } from "vitest";

import { dbClient } from "@ovr/db/client";

import { serverClient } from "@/lib/router";
import { test, describe, expect } from "@/lib/testing/fixtures";
import { serverError } from "@/lib/utils/errors";

vi.mock("next/headers");

const { logError } = vi.hoisted(() => ({ logError: vi.fn() }));

vi.mock("@ovr/logger", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@ovr/logger")>();
  return {
    ...actual,
    createLogger: (name: string) =>
      name === "rpc" || name === "page"
        ? { ...actual.createLogger(name), error: logError }
        : actual.createLogger(name),
  };
});

describe("unexpected errors", () => {
  test("should log a procedure that fails unexpectedly", async ({ admin: _ }) => {
    vi.spyOn(dbClient.projects, "countProjects").mockRejectedValue(
      new Error("simulated db failure"),
    );

    const [error] = await serverClient.projects.count();

    expect(error).not.toBeNull();
    expect(logError).toHaveBeenCalledWith(
      expect.objectContaining({
        err: expect.objectContaining({ message: "simulated db failure" }),
      }),
      "unexpected error",
    );
  });

  test("should log what is wrong with a result that breaks the contract", async ({ admin: _ }) => {
    vi.spyOn(dbClient.projects, "countProjects").mockResolvedValue(Number.NaN);

    const [error] = await serverClient.projects.count();

    expect(error).toMatchObject({ code: "INTERNAL_SERVER_ERROR" });
    expect(logError).toHaveBeenCalledWith(
      expect.objectContaining({
        err: expect.objectContaining({ message: "Output validation failed" }),
        issues: [expect.objectContaining({ path: ["total"] })],
      }),
      "unexpected error",
    );
  });

  test("should not log an error that a procedure returns on purpose", async () => {
    const [error] = await serverClient.projects.count();

    expect(error).toMatchObject({ code: "UNAUTHORIZED" });
    expect(logError).not.toHaveBeenCalled();
  });

  test("should not log a procedure that Next aborted", async ({ admin: _ }) => {
    vi.spyOn(dbClient.projects, "countProjects").mockRejectedValue(
      new DOMException("This operation was aborted", "AbortError"),
    );

    const [error] = await serverClient.projects.count();

    expect(error).not.toBeNull();
    expect(logError).not.toHaveBeenCalled();
  });

  test("should log the original error when a page fails", async ({ admin: _ }) => {
    const databaseError = new Error("simulated db failure");
    vi.spyOn(dbClient.projects, "countProjects").mockRejectedValue(databaseError);

    const [error] = await serverClient.projects.count();

    expect(() => serverError(error)).toThrow("An unexpected server error occurred");
    expect(logError).toHaveBeenCalledWith({ err: databaseError }, "unhandled page error");
  });

  test("should throw the original error to a router client", async ({ admin: _ }) => {
    const abortError = new DOMException("This operation was aborted", "AbortError");
    vi.spyOn(dbClient.projects, "countProjects").mockRejectedValue(abortError);

    const routerClient = createRouterClient(serverClient);

    await expect(routerClient.projects.count()).rejects.toBe(abortError);
  });

  test("should give Next its own prerender errors back", async ({ admin: _ }) => {
    const prerenderError = Object.assign(new Error("the prerender is complete"), {
      digest: "HANGING_PROMISE_REJECTION",
    });
    vi.spyOn(dbClient.projects, "countProjects").mockRejectedValue(prerenderError);

    const [error] = await serverClient.projects.count();

    expect(() => serverError(error)).toThrow(prerenderError);
    expect(logError).not.toHaveBeenCalled();
  });

  test("should keep the original error out of the result", async ({ admin: _ }) => {
    vi.spyOn(dbClient.projects, "countProjects").mockRejectedValue(
      new Error("simulated db failure"),
    );

    const [error] = await serverClient.projects.count();

    expect(error).toStrictEqual({
      defined: false,
      code: "INTERNAL_SERVER_ERROR",
      status: 500,
      message: "Internal server error",
      data: undefined,
    });
  });
});
