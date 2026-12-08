import { createDb, db, sql } from "../db";
import { buildPoolConfig } from "../pool";
import { describe, expect, test } from "./fixtures";

describe("database connections", () => {
  test("should reject a transaction whose connection the database closed, and keep serving others", async ({
    openPool,
  }) => {
    const pool = openPool();

    const transaction = createDb(pool).transaction(async (tx) => {
      const { rows } = await tx.execute<{ pid: number }>(sql`SELECT pg_backend_pid() AS pid`);
      await db.execute(sql`SELECT pg_terminate_backend(${rows[0]!.pid}, 5000)`);
      await tx.execute(sql`SELECT 1`);
    });

    await expect(transaction).rejects.toThrow();
    await expect(pool.query("SELECT 1 AS one")).resolves.toMatchObject({ rows: [{ one: 1 }] });
  });

  test("should not run the next query behind a transaction query that timed out", async ({
    openPool,
  }) => {
    const pool = openPool({ max: 1, query_timeout: 1_000 });

    const transaction = createDb(pool).transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_sleep(5)`);
    });

    await expect(transaction).rejects.toThrow();
    await expect(pool.query("SELECT 1 AS one")).resolves.toMatchObject({ rows: [{ one: 1 }] });
  });

  test("should reuse a transaction's connection when it commits", async ({ openPool }) => {
    const pool = openPool({ max: 1 });
    const pid = async () =>
      (await pool.query<{ pid: number }>("SELECT pg_backend_pid() AS pid")).rows[0]!.pid;
    const before = await pid();

    await createDb(pool).transaction(async (tx) => {
      await tx.execute(sql`SELECT 1`);
    });

    expect(await pid()).toBe(before);
  });
});

describe("buildPoolConfig", () => {
  test("should not open more connections than DATABASE_POOL_MAX", async ({ openPool }) => {
    const pool = openPool(
      buildPoolConfig({
        DATABASE_URL: process.env.DATABASE_URL,
        DATABASE_POOL_MAX: "2",
        DATABASE_POOL_CONNECTION_TIMEOUT_MS: "500",
      }).config,
    );

    const clients = await Promise.all([pool.connect(), pool.connect()]);

    await expect(pool.connect()).rejects.toThrow(/timeout/);
    clients.forEach((client) => client.release());
  });

  test("should have Postgres cancel a statement that runs past DATABASE_STATEMENT_TIMEOUT_MS", async ({
    openPool,
  }) => {
    const pool = openPool(
      buildPoolConfig({
        DATABASE_URL: process.env.DATABASE_URL,
        DATABASE_STATEMENT_TIMEOUT_MS: "300",
      }).config,
    );

    await expect(pool.query("SELECT pg_sleep(5)")).rejects.toThrow(/statement timeout/);
  });

  test("should fail a query the database doesn't answer within DATABASE_QUERY_TIMEOUT_MS", async ({
    openPool,
  }) => {
    const pool = openPool(
      buildPoolConfig({
        DATABASE_URL: process.env.DATABASE_URL,
        DATABASE_STATEMENT_TIMEOUT_MS: "0",
        DATABASE_QUERY_TIMEOUT_MS: "300",
      }).config,
    );

    await expect(pool.query("SELECT pg_sleep(5)")).rejects.toThrow(/timeout/);
  });
});
