import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Client, type Pool, type PoolClient, type PoolConfig } from "pg";
import { afterEach, describe, expect, test, vi } from "vitest";

import type { createLogger } from "@ovr/logger";

import { buildPoolConfig, createPool } from "../pool";
import { startTcpProxy, type TcpProxy } from "./tcpProxy";

const STATEMENT_TIMEOUT_MS = 800;
const QUERY_TIMEOUT_MS = 1_000;
const CONNECTION_TIMEOUT_MS = 1_000;
// Slack for scheduling and the round trips around each timeout.
const SLACK_MS = 1_500;

type Logger = ReturnType<typeof createLogger>;

const createTestLogger = () => ({
  warn: vi.fn<(...args: unknown[]) => void>(),
  info: vi.fn<(...args: unknown[]) => void>(),
  error: vi.fn<(...args: unknown[]) => void>(),
});

const pools: Pool[] = [];
const proxies: TcpProxy[] = [];

afterEach(async () => {
  await Promise.all(pools.splice(0).map((pool) => pool.end().catch(() => {})));
  await Promise.all(proxies.splice(0).map((proxy) => proxy.close()));
});

const setup = async (overrides: PoolConfig = {}) => {
  const proxy = await startTcpProxy(process.env.DATABASE_URL!);
  proxies.push(proxy);

  const config: PoolConfig = {
    connectionString: proxy.url,
    max: 3,
    connectionTimeoutMillis: CONNECTION_TIMEOUT_MS,
    statement_timeout: STATEMENT_TIMEOUT_MS,
    query_timeout: QUERY_TIMEOUT_MS,
    ...overrides,
  };
  const logger = createTestLogger();
  const pool = createPool(config, logger as unknown as Logger);
  pools.push(pool);

  // Every client that failed, so the test can check none is handed out again.
  const failed = new Set<PoolClient>();
  const reused: PoolClient[] = [];
  pool.on("acquire", (client) => {
    if (failed.has(client)) {
      reused.push(client);
    }
  });
  pool.on("release", (err, client) => {
    const internals = client as PoolClient & { _ending?: boolean; _queryable?: boolean };
    if (err || internals._ending || internals._queryable === false) {
      failed.add(client);
    }
  });

  return { proxy, pool, logger, db: drizzle({ client: pool }), failed, reused };
};

const withAdminClient = async <T>(run: (client: Client) => Promise<T>): Promise<T> => {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    return await run(client);
  } finally {
    await client.end();
  }
};

const backendPid = async (client: PoolClient) =>
  (await client.query<{ pid: number }>("SELECT pg_backend_pid() AS pid")).rows[0]!.pid;

const terminate = (pid: number) =>
  withAdminClient((admin) => admin.query("SELECT pg_terminate_backend($1)", [pid]));

const timed = async (operation: Promise<unknown>) => {
  const startedAt = Date.now();
  const result = await operation.then(
    () => ({ ok: true as const }),
    (error: unknown) => ({ ok: false as const, error }),
  );
  return { ...result, ms: Date.now() - startedAt };
};

const eventually = async (operation: () => Promise<unknown>, withinMs: number) => {
  const deadline = Date.now() + withinMs;
  for (;;) {
    try {
      return await operation();
    } catch (error) {
      if (Date.now() > deadline) {
        throw error;
      }
    }
  }
};

describe("createPool", () => {
  // Regression test: a FATAL or socket error on a checked-out client used to be an
  // unhandled 'error' event, which exits the process.
  test("should not crash when a checked-out client's connection is killed by the server", async () => {
    const { pool, logger } = await setup();
    const client = await pool.connect();
    const pid = await backendPid(client);

    await terminate(pid);
    await vi.waitFor(() =>
      expect(logger.warn).toHaveBeenCalledWith(
        expect.objectContaining({ err: expect.any(Error) }),
        "database connection failed",
      ),
    );

    await expect(client.query("SELECT 1")).rejects.toThrow(/not queryable/);
    client.release();
    expect(pool.totalCount).toBe(0);
    await expect(pool.query("SELECT 1 AS one")).resolves.toMatchObject({ rows: [{ one: 1 }] });
  });

  test("should not crash when a checked-out client's socket is reset", async () => {
    const { pool, proxy, logger } = await setup();
    const client = await pool.connect();

    proxy.resetAll();
    await vi.waitFor(() =>
      expect(logger.warn).toHaveBeenCalledWith(
        expect.objectContaining({ err: expect.objectContaining({ code: "ECONNRESET" }) }),
        "database connection failed",
      ),
    );

    await expect(client.query("SELECT 1")).rejects.toThrow(/not queryable/);
    client.release();
    await expect(pool.query("SELECT 1 AS one")).resolves.toMatchObject({ rows: [{ one: 1 }] });
  });

  test("should reject a transaction whose connection dies and not reuse that connection", async () => {
    const { pool, db, failed, reused } = await setup();

    const transaction = db.transaction(async (tx) => {
      const { rows } = await tx.execute<{ pid: number }>(sql`SELECT pg_backend_pid() AS pid`);
      await terminate(rows[0]!.pid);
      await tx.execute(sql`SELECT 1`);
    });

    await expect(transaction).rejects.toThrow(/Failed query/);
    expect(failed.size).toBe(1);
    await expect(pool.query("SELECT 1 AS one")).resolves.toMatchObject({ rows: [{ one: 1 }] });
    expect(reused).toEqual([]);
  });

  // drizzle's transaction() releases its client without the error, so pg-pool would put
  // a client back with the timed-out query still running on it.
  test("should close a transaction's client whose query timed out instead of reusing it", async () => {
    const { pool, db, failed, reused } = await setup({ statement_timeout: undefined });

    const transaction = timed(db.transaction(async (tx) => tx.execute(sql`SELECT pg_sleep(3)`)));

    expect(await transaction).toMatchObject({ ok: false });
    expect(failed.size).toBe(1);
    await vi.waitFor(() => expect(pool.totalCount).toBe(0));

    const next = await timed(pool.query("SELECT 1"));
    expect(next).toMatchObject({ ok: true });
    expect(next.ms).toBeLessThan(QUERY_TIMEOUT_MS);
    expect(reused).toEqual([]);
  });

  test("should drop an idle client whose connection the server killed", async () => {
    const { pool } = await setup();
    const client = await pool.connect();
    const pid = await backendPid(client);
    client.release();

    await terminate(pid);
    await vi.waitFor(() => expect(pool.totalCount).toBe(0));

    await expect(pool.query("SELECT 1 AS one")).resolves.toMatchObject({ rows: [{ one: 1 }] });
  });

  // The database stops answering mid-query, the way it does when it runs out of memory,
  // crashes, or the network drops packets, and later comes back.
  test("should reject every affected query within its timeout and recover without a restart", async () => {
    const { pool, db, proxy, failed, reused } = await setup();

    // One idle client, one checked out, one inside a transaction.
    const idle = await pool.connect();
    const checkedOut = await pool.connect();
    const inTransaction = await pool.connect();
    idle.release();
    inTransaction.release();

    let markTransactionStarted = () => {};
    const transactionStarted = new Promise<void>((resolve) => (markTransactionStarted = resolve));
    const transaction = timed(
      db.transaction(async (tx) => {
        await tx.execute(sql`SELECT 1`);
        markTransactionStarted();
        await tx.execute(sql`SELECT pg_sleep(0.3)`);
      }),
    );
    await transactionStarted;
    const checkedOutQuery = timed(checkedOut.query("SELECT pg_sleep(0.3)"));
    const poolQuery = timed(pool.query("SELECT pg_sleep(0.3)"));

    proxy.blackhole();

    const [checkedOutResult, poolQueryResult, transactionResult] = await Promise.all([
      checkedOutQuery,
      poolQuery,
      transaction,
    ]);
    checkedOut.release();

    expect(checkedOutResult).toMatchObject({ ok: false });
    expect(checkedOutResult.ms).toBeLessThan(QUERY_TIMEOUT_MS + SLACK_MS);
    expect(poolQueryResult).toMatchObject({ ok: false });
    expect(poolQueryResult.ms).toBeLessThan(QUERY_TIMEOUT_MS + SLACK_MS);
    // The transaction's ROLLBACK waits out its own query timeout behind the stuck query.
    expect(transactionResult).toMatchObject({ ok: false });
    expect(transactionResult.ms).toBeLessThan(2 * QUERY_TIMEOUT_MS + SLACK_MS);

    // While the database is down, new work fails fast instead of queueing forever.
    const duringOutage = await timed(pool.query("SELECT 1"));
    expect(duringOutage).toMatchObject({ ok: false });
    expect(duringOutage.ms).toBeLessThan(QUERY_TIMEOUT_MS + CONNECTION_TIMEOUT_MS + SLACK_MS);

    proxy.restore();
    const recoveredAt = Date.now();

    await eventually(() => pool.query("SELECT 1"), QUERY_TIMEOUT_MS + SLACK_MS);
    expect(Date.now() - recoveredAt).toBeLessThan(QUERY_TIMEOUT_MS + SLACK_MS);

    await expect(
      db.transaction(async (tx) => tx.execute(sql`SELECT 1 AS one`)),
    ).resolves.toMatchObject({ rows: [{ one: 1 }] });
    await Promise.all(Array.from({ length: 6 }, () => pool.query("SELECT 1")));

    expect(failed.size).toBeGreaterThanOrEqual(3);
    expect(reused).toEqual([]);
  });
});

describe("buildPoolConfig", () => {
  const poolFromEnv = (env: NodeJS.ProcessEnv) => {
    const pool = createPool(buildPoolConfig(env).config, createTestLogger() as unknown as Logger);
    pools.push(pool);
    return pool;
  };

  test("should cap open connections at DATABASE_POOL_MAX", async () => {
    const appName = `ovr_pool_max_${Date.now()}`;
    const pool = poolFromEnv({
      DATABASE_URL: `${process.env.DATABASE_URL}?application_name=${appName}`,
      DATABASE_POOL_MAX: "3",
    });

    let peak = 0;
    const sample = setInterval(() => {
      withAdminClient((admin) =>
        admin.query<{ count: string }>(
          "SELECT count(*) FROM pg_stat_activity WHERE application_name = $1",
          [appName],
        ),
      ).then(
        ({ rows }) => (peak = Math.max(peak, Number(rows[0]!.count))),
        () => {},
      );
    }, 50);

    try {
      await Promise.all(Array.from({ length: 12 }, () => pool.query("SELECT pg_sleep(0.2)")));
    } finally {
      clearInterval(sample);
    }

    expect(pool.totalCount).toBeLessThanOrEqual(3);
    expect(peak).toBeGreaterThan(0);
    expect(peak).toBeLessThanOrEqual(3);
  });

  test("should have Postgres cancel a statement that runs past DATABASE_STATEMENT_TIMEOUT_MS", async () => {
    const pool = poolFromEnv({
      DATABASE_URL: process.env.DATABASE_URL,
      DATABASE_STATEMENT_TIMEOUT_MS: "300",
      DATABASE_QUERY_TIMEOUT_MS: "2000",
    });

    await expect(pool.query("SELECT pg_sleep(5)")).rejects.toThrow(/statement timeout/);
    await expect(pool.query("SELECT 1 AS one")).resolves.toMatchObject({ rows: [{ one: 1 }] });
  });

  test("should have a query fail when the database stops answering for DATABASE_QUERY_TIMEOUT_MS", async () => {
    const proxy = await startTcpProxy(process.env.DATABASE_URL!);
    proxies.push(proxy);
    const pool = poolFromEnv({
      DATABASE_URL: proxy.url,
      DATABASE_STATEMENT_TIMEOUT_MS: "0",
      DATABASE_QUERY_TIMEOUT_MS: "500",
    });
    await pool.query("SELECT 1");

    proxy.blackhole();
    const result = await timed(pool.query("SELECT 1"));

    expect(result).toMatchObject({ ok: false });
    expect(result.ms).toBeLessThan(500 + SLACK_MS);
  });
});
