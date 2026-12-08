import { drizzle } from "drizzle-orm/node-postgres";
import type { Pool } from "pg";
export { sql } from "drizzle-orm";

import { createPool } from "./pool";
import * as schema from "./schema";
import { buildDatabaseUrl } from "./url";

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

export const db = createDb(createPool({ connectionString: buildDatabaseUrl() }));

export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type DbClient = typeof db | Transaction;
