import { drizzle } from "drizzle-orm/node-postgres";
import type { Pool } from "pg";
export { sql } from "drizzle-orm";

import { createLogger } from "@ovr/logger";

import { buildPoolConfig, createPool, type PoolSettings } from "./pool";
import * as schema from "./schema";

const logger = createLogger("db");

// Next.js bundles instrumentation and the app separately, so this module can load more
// than once in one process. Share one pool, so DATABASE_POOL_MAX caps the whole process.
const shared = globalThis as typeof globalThis & {
  __ovrDatabasePool?: { pool: Pool; settings: PoolSettings };
};

const createSharedPool = () => {
  const { config, settings, warnings } = buildPoolConfig();

  for (const warning of warnings) {
    logger.warn(warning);
  }
  logger.info(settings, "database pool settings");

  return { pool: createPool(config, logger), settings };
};

shared.__ovrDatabasePool ??= createSharedPool();

export const pool = shared.__ovrDatabasePool.pool;

export const poolSettings = shared.__ovrDatabasePool.settings;

export const db = drizzle({ schema, client: pool, casing: "snake_case" });

export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type DbClient = typeof db | Transaction;
