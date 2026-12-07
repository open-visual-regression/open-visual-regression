import { Pool, type PoolClient, type PoolConfig } from "pg";

import type { createLogger } from "@ovr/logger";

type Logger = ReturnType<typeof createLogger>;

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
