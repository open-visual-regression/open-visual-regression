import { drizzle } from "drizzle-orm/node-postgres";
import type { Pool } from "pg";
export { sql } from "drizzle-orm";

import { createLogger } from "@ovr/logger";

import { createPool } from "./pool";
import * as schema from "./schema";
import { buildDatabaseUrl } from "./url";

const logger = createLogger("db");

// Next.js bundles instrumentation and the app separately, so this module can load more
// than once in one process. Share one pool, so the process doesn't open two.
const shared = globalThis as typeof globalThis & { __ovrDatabasePool?: Pool };

shared.__ovrDatabasePool ??= createPool({ connectionString: buildDatabaseUrl() }, logger);

export const pool = shared.__ovrDatabasePool;

export const db = drizzle({ schema, client: pool, casing: "snake_case" });

export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type DbClient = typeof db | Transaction;
