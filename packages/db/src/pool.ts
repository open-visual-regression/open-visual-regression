import { Pool, type PoolClient, type PoolConfig } from "pg";
import { z } from "zod";

import type { createLogger } from "@ovr/logger";

import { buildDatabaseUrl } from "./url";

type Logger = ReturnType<typeof createLogger>;

export type PoolSettings = {
  /** Most connections one process opens. */
  max: number;
  /** How long to wait for a free connection, or for a new one to connect. 0 waits forever. */
  connectionTimeoutMs: number;
  /** How long an unused connection stays open. 0 keeps it open. */
  idleTimeoutMs: number;
  keepAlive: boolean;
  keepAliveInitialDelayMs: number;
  /** Server-side: Postgres cancels a statement that runs longer. 0 turns it off. */
  statementTimeoutMs: number;
  /** Client-side: the query rejects if the server doesn't answer in time. 0 turns it off. */
  queryTimeoutMs: number;
};

export const DEFAULT_POOL_SETTINGS: PoolSettings = {
  max: 10,
  connectionTimeoutMs: 30_000,
  idleTimeoutMs: 10_000,
  keepAlive: true,
  keepAliveInitialDelayMs: 10_000,
  statementTimeoutMs: 60_000,
  queryTimeoutMs: 65_000,
};

export type BuiltPoolConfig = {
  config: PoolConfig;
  settings: PoolSettings;
  /** Invalid or conflicting settings, for the caller to log. Never contains the URL. */
  warnings: string[];
};

const isBlank = (raw: string | undefined): raw is undefined =>
  raw === undefined || raw.trim() === "";

const readInt = (
  env: NodeJS.ProcessEnv,
  name: string,
  min: number,
  fallback: number,
  warnings: string[],
): number => {
  const raw = env[name];
  if (isBlank(raw)) {
    return fallback;
  }

  const parsed = z.coerce.number().int().min(min).safeParse(raw.trim());
  if (!parsed.success) {
    warnings.push(`${name} must be a whole number of at least ${min}; using ${fallback}`);
    return fallback;
  }
  return parsed.data;
};

const readBoolean = (
  env: NodeJS.ProcessEnv,
  name: string,
  fallback: boolean,
  warnings: string[],
): boolean => {
  const raw = env[name];
  if (isBlank(raw)) {
    return fallback;
  }

  const parsed = z.enum(["true", "false", "1", "0"]).safeParse(raw.trim().toLowerCase());
  if (!parsed.success) {
    warnings.push(`${name} must be true or false; using ${fallback}`);
    return fallback;
  }
  return parsed.data === "true" || parsed.data === "1";
};

// pg reads these from the URL too, and a URL value wins over a constructor option.
const readUrlTimeout = (connectionString: string, param: string): number | undefined => {
  try {
    const raw = new URL(connectionString).searchParams.get(param);
    if (raw === null) {
      return undefined;
    }
    const value = Number.parseInt(raw, 10);
    return Number.isNaN(value) ? undefined : value;
  } catch {
    return undefined;
  }
};

/**
 * Pool options from the environment. Pure, so it can be tested without a database.
 *
 * `statement_timeout` and `query_timeout` in `DATABASE_URL` keep working and win over
 * `DATABASE_STATEMENT_TIMEOUT_MS` and `DATABASE_QUERY_TIMEOUT_MS`, as they always have in pg.
 */
export const buildPoolConfig = (env: NodeJS.ProcessEnv = process.env): BuiltPoolConfig => {
  const warnings: string[] = [];
  const defaults = DEFAULT_POOL_SETTINGS;
  const connectionString = buildDatabaseUrl(env);

  const envStatementTimeoutMs = readInt(
    env,
    "DATABASE_STATEMENT_TIMEOUT_MS",
    0,
    defaults.statementTimeoutMs,
    warnings,
  );
  const envQueryTimeoutMs = readInt(
    env,
    "DATABASE_QUERY_TIMEOUT_MS",
    0,
    defaults.queryTimeoutMs,
    warnings,
  );

  const settings: PoolSettings = {
    max: readInt(env, "DATABASE_POOL_MAX", 1, defaults.max, warnings),
    connectionTimeoutMs: readInt(
      env,
      "DATABASE_POOL_CONNECTION_TIMEOUT_MS",
      0,
      defaults.connectionTimeoutMs,
      warnings,
    ),
    idleTimeoutMs: readInt(
      env,
      "DATABASE_POOL_IDLE_TIMEOUT_MS",
      0,
      defaults.idleTimeoutMs,
      warnings,
    ),
    keepAlive: readBoolean(env, "DATABASE_POOL_KEEPALIVE", defaults.keepAlive, warnings),
    keepAliveInitialDelayMs: readInt(
      env,
      "DATABASE_POOL_KEEPALIVE_INITIAL_DELAY_MS",
      0,
      defaults.keepAliveInitialDelayMs,
      warnings,
    ),
    statementTimeoutMs:
      readUrlTimeout(connectionString, "statement_timeout") ?? envStatementTimeoutMs,
    queryTimeoutMs: readUrlTimeout(connectionString, "query_timeout") ?? envQueryTimeoutMs,
  };

  // If the client gives up first, the server keeps running the statement it abandoned.
  if (
    settings.statementTimeoutMs > 0 &&
    settings.queryTimeoutMs > 0 &&
    settings.queryTimeoutMs <= settings.statementTimeoutMs
  ) {
    warnings.push(
      `the query timeout (${settings.queryTimeoutMs}ms) should be longer than the statement timeout (${settings.statementTimeoutMs}ms), so Postgres cancels a slow statement before the client abandons it`,
    );
  }

  return {
    config: {
      connectionString,
      max: settings.max,
      connectionTimeoutMillis: settings.connectionTimeoutMs,
      idleTimeoutMillis: settings.idleTimeoutMs,
      keepAlive: settings.keepAlive,
      keepAliveInitialDelayMillis: settings.keepAliveInitialDelayMs,
      // pg treats 0 as "not set", which is what a 0 here means.
      statement_timeout: settings.statementTimeoutMs || undefined,
      query_timeout: settings.queryTimeoutMs || undefined,
    },
    settings,
    warnings,
  };
};

// pg-pool reads the same private fields to decide whether a released client is reusable.
type ClientInternals = { _activeQuery?: unknown; _queryQueue?: unknown[] };

const hasUnfinishedQuery = (client: PoolClient): boolean => {
  const internals = client as PoolClient & ClientInternals;
  return Boolean(internals._activeQuery) || (internals._queryQueue?.length ?? 0) > 0;
};

/**
 * A pg Pool that never crashes the process on a connection error and never hands out a
 * connection that is stuck on an earlier query.
 *
 * - pg-pool only listens for `error` on idle clients and removes its listener at checkout,
 *   so a socket error, or a FATAL from the server, on a checked-out client (such as one in
 *   a drizzle transaction) is an unhandled `error` event that kills the process. Every
 *   client gets its own listener for its whole life. The error still reaches the caller,
 *   because pg also rejects the query that was running, and every later query on that client.
 * - pg-pool already discards a client whose socket failed when it is released. It does not
 *   discard one whose query hit `query_timeout`: pg only rejects the promise and the query
 *   stays active on the connection. `pool.query()` passes the error to `release()`, which
 *   discards it, but drizzle's `transaction()` calls `release()` without one. So any client
 *   released with a query still in flight is ended, which also destroys its socket.
 *
 * TCP keepalive alone doesn't free a connection to a database that went away mid-query:
 * Node sets only the first probe's delay, and Linux's default interval and probe count
 * take about 11 more minutes. The query timeout is what bounds that wait.
 */
export const createPool = (config: PoolConfig, logger: Logger): Pool => {
  const pool = new Pool(config);

  // Logged by the client's own listener below.
  pool.on("error", () => {});

  pool.on("connect", (client) => {
    client.on("error", (err) => {
      logger.warn({ err }, "database connection failed");
    });
  });

  pool.on("release", (err, client) => {
    if (err || !hasUnfinishedQuery(client)) {
      return;
    }

    logger.warn("closing a database connection that was released with a query still running");
    // Sets client._ending synchronously, so pg-pool removes it instead of reusing it.
    client.end().catch(() => {});
  });

  return pool;
};
