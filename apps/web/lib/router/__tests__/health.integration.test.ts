import { beforeEach, vi } from "vitest";

import { db } from "@ovr/db/db";

import { GET } from "@/app/api/rpc/[...path]/route";
import { resetReadinessForTesting } from "@/lib/health/readiness";
import { serverClient } from "@/lib/router";
import { test, describe, expect } from "@/lib/testing/fixtures";

vi.mock("next/headers");

const breakDatabase = () =>
  vi.spyOn(db, "execute").mockRejectedValue(new Error("simulated db failure"));

const breakRedis = () => vi.stubEnv("REDIS_URL", "redis://127.0.0.1:1");

const probe = (path: string) => GET(new Request(`http://localhost/api/rpc/health/${path}`));

beforeEach(() => {
  resetReadinessForTesting();
});

describe("health", () => {
  describe("health.live", () => {
    test("should return ok without querying the database", async () => {
      const executeSpy = vi.spyOn(db, "execute");

      const [error, data] = await serverClient.health.live();

      expect(error).toBeNull();
      expect(data).toEqual({ status: "ok" });
      expect(executeSpy).not.toHaveBeenCalled();
    });

    test("should respond 200 while the database and Redis are down", async () => {
      breakDatabase();
      breakRedis();

      const response = await probe("live");

      expect(response.status).toBe(200);
    });
  });

  describe("health.ready", () => {
    test("should return ok when the database and Redis are reachable", async () => {
      const [error, data] = await serverClient.health.ready();

      expect(error).toBeNull();
      expect(data).toEqual({ status: "ok", checks: { redis: "ok", database: "ok" } });
    });

    test.for([
      ["the database", breakDatabase, { redis: "ok", database: "error" }],
      ["Redis", breakRedis, { redis: "error", database: "ok" }],
    ] as const)(
      "should fail with 503 when %s is down before it has ever been reached",
      async ([, breakDependency, checks]) => {
        breakDependency();

        const [error] = await serverClient.health.ready();
        const response = await probe("ready");

        expect(error).toMatchObject({
          code: "SERVICE_UNAVAILABLE",
          status: 503,
          data: { status: "degraded", checks },
        });
        expect(response.status).toBe(503);
      },
    );

    test.for([
      ["the database", breakDatabase, { redis: "ok", database: "error" }],
      ["Redis", breakRedis, { redis: "error", database: "ok" }],
    ] as const)(
      "should stay ready and report degraded when %s goes down after it was reached",
      async ([, breakDependency, checks]) => {
        expect((await probe("ready")).status).toBe(200);
        breakDependency();

        const [error, data] = await serverClient.health.ready();
        const response = await probe("ready");

        expect(error).toBeNull();
        expect(data).toEqual({ status: "degraded", checks });
        expect(response.status).toBe(200);
      },
    );

    test("should fail with 503 on any outage when OVR_READINESS_REQUIRE_DEPENDENCIES is true", async () => {
      vi.stubEnv("OVR_READINESS_REQUIRE_DEPENDENCIES", "true");
      expect((await probe("ready")).status).toBe(200);
      breakDatabase();

      const response = await probe("ready");

      expect(response.status).toBe(503);
    });

    test("should become ready once the dependencies answer", async () => {
      const execute = breakDatabase();
      expect((await probe("ready")).status).toBe(503);

      execute.mockRestore();

      expect((await probe("ready")).status).toBe(200);
    });
  });
});
