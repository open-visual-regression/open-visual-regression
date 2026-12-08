import { Pool, type PoolConfig } from "pg";

import { createLogger } from "@ovr/logger";

const logger = createLogger("db");

export const createPool = (config: PoolConfig) => {
  const pool = new Pool(config);

  // Idle client errors are already logged by the client listener below. This only keeps them from crashing the process.
  pool.on("error", () => {});

  // pg-pool only listens for errors on idle clients, so an error on a checked-out client would crash the process.
  pool.on("connect", (client) => {
    client.on("error", (err) => {
      logger.warn({ err }, "database connection failed");
    });
  });

  return pool;
};
