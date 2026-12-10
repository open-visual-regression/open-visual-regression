import type { Pool } from "pg";

import { observeGauges } from "@ovr/metrics";

import { pool as defaultPool } from "./db";

/**
 * Reports how full the process's connection pool is, so saturation shows up before it
 * becomes an outage: alert when `waiting` stays above 0 or `connections` sits at `max`.
 * Call it after the app starts metrics.
 */
export const observeDatabasePool = (component: string, pool: Pool = defaultPool): (() => void) =>
  observeGauges(
    {
      connections: {
        name: "ovr.db.pool.connections",
        description: "Open database connections in this process's pool, idle or in use.",
      },
      idle: {
        name: "ovr.db.pool.connections.idle",
        description: "Open database connections in this process's pool that are not in use.",
      },
      waiting: {
        name: "ovr.db.pool.waiting",
        description: "Callers waiting for a free database connection from this process's pool.",
      },
      max: {
        name: "ovr.db.pool.connections.max",
        description: "Most database connections this process's pool may open.",
      },
    },
    (observe) => {
      const attributes = { component };
      observe("connections", pool.totalCount, attributes);
      observe("idle", pool.idleCount, attributes);
      observe("waiting", pool.waitingCount, attributes);
      observe("max", pool.options.max ?? 10, attributes);
    },
  );
