import { z } from "zod";

import { db, sql } from "@ovr/db/db";
import { createLogger } from "@ovr/logger";
import { buildRedisConnection } from "@ovr/queue";

const logger = createLogger("health");

const CHECK_TIMEOUT_MS = 2_000;

type CheckStatus = "ok" | "error";

export type Readiness = {
  status: "ok" | "degraded";
  checks: { redis: CheckStatus; database: CheckStatus };
};

const withTimeout = async <T>(operation: Promise<T>, check: string): Promise<T> => {
  let timer: NodeJS.Timeout | undefined;

  try {
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error(`${check} check timed out after ${CHECK_TIMEOUT_MS}ms`)),
          CHECK_TIMEOUT_MS,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
};

const checkRedis = async (): Promise<CheckStatus> => {
  const connection = buildRedisConnection(process.env.REDIS_URL ?? "redis://localhost:6379", {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    retryStrategy: () => null,
  });

  connection.on("error", () => {});

  try {
    await withTimeout(
      (async () => {
        await connection.connect();
        await connection.ping();
      })(),
      "redis",
    );
    return "ok";
  } catch (err) {
    logger.error({ err, check: "redis" }, "health check failed");
    return "error";
  } finally {
    connection.disconnect();
  }
};

// Through the shared pool, so a pool that is exhausted or stuck shows up here too.
const checkDatabase = async (): Promise<CheckStatus> => {
  try {
    await withTimeout(db.execute(sql`SELECT 1`), "database");
    return "ok";
  } catch (err) {
    logger.error({ err, check: "database" }, "health check failed");
    return "error";
  }
};

const requireDependencies = () =>
  z
    .enum(["true", "false"])
    .catch("false")
    .parse(process.env.OVR_READINESS_REQUIRE_DEPENDENCIES?.trim().toLowerCase()) === "true";

let dependenciesReached = false;

/**
 * Whether this pod should take traffic.
 *
 * Every pod shares the database and Redis, so when one of them is down, failing readiness
 * takes every pod out of the Service at once and turns every route, even ones that don't
 * need it, into a 503. So readiness only fails until both have answered once: a pod
 * whose configuration can't reach them never takes traffic, and a rollout with a bad
 * configuration stalls while the old pods keep serving. After that it reports outages in
 * `checks` without failing, unless OVR_READINESS_REQUIRE_DEPENDENCIES=true.
 */
export const checkReadiness = async (): Promise<{ ready: boolean; body: Readiness }> => {
  const [redis, database] = await Promise.all([checkRedis(), checkDatabase()]);
  const healthy = redis === "ok" && database === "ok";

  if (healthy) {
    dependenciesReached = true;
  }

  return {
    ready: healthy || (dependenciesReached && !requireDependencies()),
    body: { status: healthy ? "ok" : "degraded", checks: { redis, database } },
  };
};

export const resetReadinessForTesting = () => {
  dependenciesReached = false;
};
