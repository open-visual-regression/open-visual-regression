import { vi } from "vitest";

import { dbClient } from "@ovr/db/client";

import { serverClient } from "@/lib/router";
import { test, describe, expect } from "@/lib/testing/fixtures";

vi.mock("next/headers");

const { logError } = vi.hoisted(() => ({ logError: vi.fn() }));

vi.mock("@ovr/logger", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@ovr/logger")>();
  return {
    ...actual,
    createLogger: (name: string) =>
      name === "rpc"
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

  test("should not log a procedure that Next aborted", async ({ admin: _ }) => {
    vi.spyOn(dbClient.projects, "countProjects").mockRejectedValue(
      new DOMException("This operation was aborted", "AbortError"),
    );

    const [error] = await serverClient.projects.count();

    expect(error).not.toBeNull();
    expect(logError).not.toHaveBeenCalled();
  });
});
