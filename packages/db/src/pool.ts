import { Pool, type PoolClient, type PoolConfig } from "pg";

import { createLogger } from "@ovr/logger";

const logger = createLogger("db");

// pg has no public way to tell whether a client still has a query running.
const hasActiveQuery = (client: PoolClient) =>
  Boolean((client as PoolClient & { _activeQuery?: unknown })._activeQuery);

export const createPool = (config: PoolConfig) => {
  const pool = new Pool(config);

  pool.on("error", () => {});

  // pg-pool only listens for errors on idle clients, so an error on a checked-out client would crash the process.
  pool.on("connect", (client) => {
    client.on("error", (err) => {
      logger.warn({ err }, "database connection failed");
    });
  });

  // drizzle's transaction() releases a client without its error, even when its query timed out and is still
  // running. Ending it here makes pg-pool drop it instead of handing it out again.
  pool.on("release", (err, client) => {
    if (err || !hasActiveQuery(client)) {
      return;
    }

    logger.warn("closing a database connection that was released with a query still running");
    client.end().catch(() => {});
  });

  return pool;
};
