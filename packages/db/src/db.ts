import { drizzle } from "drizzle-orm/node-postgres";
import type { Pool } from "pg";
export { sql } from "drizzle-orm";

import { createLogger } from "@ovr/logger";

import { buildPoolConfig, createPool } from "./pool";
import * as schema from "./schema";

export const createDb = (pool: Pool) => {
  const db = drizzle({ schema, client: pool, casing: "snake_case" });

  // drizzle releases a transaction's connection without its error, so a connection still running a
  // timed-out query would be reused. Releasing it with the error makes pg-pool close it.
  const transaction: typeof db.transaction = async (run, config) => {
    const connection = await pool.connect();
    try {
      const tx = drizzle({ schema, client: connection, casing: "snake_case" });
      const result = await tx.transaction(run, config);
      connection.release();
      return result;
    } catch (error) {
      connection.release(error instanceof Error ? error : true);
      throw error;
    }
  };

  return Object.assign(db, { transaction });
};

const logger = createLogger("db");

const { config, settings, warnings } = buildPoolConfig();

for (const warning of warnings) {
  logger.warn(warning);
}
logger.info(settings, "database pool settings");

export const pool = createPool(config);

export const db = createDb(pool);

export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type DbClient = typeof db | Transaction;
