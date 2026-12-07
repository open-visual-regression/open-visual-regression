import { describe, expect, test } from "vitest";

import { startMetrics } from "@ovr/metrics/server";

import { pool } from "../db";
import { observeDatabasePool } from "../metrics";

describe("observeDatabasePool", () => {
  test("should report the pool's connections, idle connections, waiters and max by component", async () => {
    const metrics = await startMetrics({ serviceName: "ovr-test", port: 0, host: "127.0.0.1" });
    const stop = observeDatabasePool("worker");
    const client = await pool.connect();

    try {
      const body = await (await fetch(`http://127.0.0.1:${metrics!.port}/metrics`)).text();

      expect(body).toMatch(/^ovr_db_pool_connections\{component="worker"\} [1-9]/m);
      expect(body).toMatch(/^ovr_db_pool_connections_idle\{component="worker"\} \d+/m);
      expect(body).toMatch(/^ovr_db_pool_waiting\{component="worker"\} 0/m);
      expect(body).toMatch(/^ovr_db_pool_connections_max\{component="worker"\} 10/m);
    } finally {
      client.release();
      stop();
      await metrics!.shutdown();
    }
  });
});
