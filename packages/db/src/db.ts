import { drizzle } from "drizzle-orm/node-postgres";
export { sql } from "drizzle-orm";

import { createPool } from "./pool";
import * as schema from "./schema";
import { buildDatabaseUrl } from "./url";

const client = createPool({ connectionString: buildDatabaseUrl() });

export const db = drizzle({ schema, client, casing: "snake_case" });

export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type DbClient = typeof db | Transaction;
