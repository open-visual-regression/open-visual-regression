import { vi } from "vitest";

import { mocks } from "@ovr/mocks";

import { auth } from "@/lib/auth/auth";
import { describe, expect, it } from "@/test-utils";

import { verifyRole } from "../authorization";

vi.mock("next/headers");
vi.mock("next/server");
vi.mock("@/lib/auth/auth");
vi.mock("@ovr/db/client", () => ({
  dbClient: { organizations: { isMember: () => Promise.resolve(true) } },
}));

const mockGetSession = vi.mocked(auth.api.getSession);

describe("verifyRole", () => {
  it("should grant access when the user has the required role", async () => {
    mockGetSession.mockResolvedValue({
      user: mocks.user.generateAuthUser({ role: "admin" }),
      session: mocks.session.generateSession(),
    });

    const result = await verifyRole("admin");

    expect(result).toEqual({ status: "ok", data: true });
  });

  it("should deny access when the user does not have the required role", async () => {
    mockGetSession.mockResolvedValue({
      user: mocks.user.generateAuthUser({ role: "reviewer" }),
      session: mocks.session.generateSession(),
    });

    const result = await verifyRole("admin");

    expect(result).toEqual({ status: "ok", data: false });
  });

  it("should deny access when the user is not logged in", async () => {
    mockGetSession.mockResolvedValue(null);

    const result = await verifyRole("admin");

    expect(result).toEqual({ status: "ok", data: false });
  });

  it("should return an error when the session cannot be retrieved", async () => {
    mockGetSession.mockRejectedValue(new Error("DB connection failed"));

    const result = await verifyRole("admin");

    expect(result).toEqual({ status: "error", error: "DB connection failed" });
  });
});
