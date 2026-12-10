import { drizzle } from "drizzle-orm/node-postgres";
import type { Pool } from "pg";
export { sql } from "drizzle-orm";

import { createLogger } from "@ovr/logger";

import { buildPoolConfig, createPool } from "./pool";
import * as schema from "./schema";

const logger = createLogger("db");

const openPool = () => {
  const { config, settings, warnings } = buildPoolConfig();

  for (const warning of warnings) {
    logger.warn(warning);
  }
  logger.info(settings, "database pool settings");

  return createPool(config);
};

// Next.js loads a separate copy of this module for instrumentation, pages and route handlers, so they share the pool through globalThis.
const POOL_KEY = Symbol.for("ovr.db.pool");
const shared = globalThis as typeof globalThis & { [POOL_KEY]?: Pool };

export const pool = (shared[POOL_KEY] ??= openPool());

export const db = drizzle({ schema, client: pool, casing: "snake_case" });

export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type DbClient = typeof db | Transaction;
