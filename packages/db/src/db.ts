import { drizzle } from "drizzle-orm/node-postgres";
export { sql } from "drizzle-orm";

import { createLogger } from "@ovr/logger";

import { buildPoolConfig, createPool } from "./pool";
import * as schema from "./schema";

const logger = createLogger("db");

const { config, settings, warnings } = buildPoolConfig();

for (const warning of warnings) {
  logger.warn(warning);
}
logger.info(settings, "database pool settings");

export const pool = createPool(config, logger);

export const poolSettings = settings;

export const db = drizzle({ schema, client: pool, casing: "snake_case" });

export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type DbClient = typeof db | Transaction;
