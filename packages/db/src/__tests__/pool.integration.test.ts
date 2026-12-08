import { createDb, db, sql } from "../db";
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
