import { describe, expect, test } from "vitest";

import { DEFAULT_POOL_SETTINGS, buildPoolConfig } from "../pool";

const URL = "postgresql://ovr:secret@db:5432/ovr";

describe("buildPoolConfig", () => {
  test("should use the defaults when nothing is set", () => {
    const { config, settings, warnings } = buildPoolConfig({ DATABASE_URL: URL });

    expect(settings).toEqual(DEFAULT_POOL_SETTINGS);
    expect(config).toEqual({
      connectionString: URL,
      max: 10,
      connectionTimeoutMillis: 30_000,
      idleTimeoutMillis: 10_000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10_000,
      statement_timeout: 60_000,
      query_timeout: 65_000,
    });
    expect(warnings).toEqual([]);
  });

  test("should read every setting from the environment", () => {
    const { config, warnings } = buildPoolConfig({
      DATABASE_URL: URL,
      DATABASE_POOL_MAX: "4",
      DATABASE_POOL_CONNECTION_TIMEOUT_MS: "5000",
      DATABASE_POOL_IDLE_TIMEOUT_MS: "0",
      DATABASE_POOL_KEEPALIVE: "false",
      DATABASE_POOL_KEEPALIVE_INITIAL_DELAY_MS: "2000",
      DATABASE_STATEMENT_TIMEOUT_MS: "15000",
      DATABASE_QUERY_TIMEOUT_MS: "20000",
    });

    expect(config).toMatchObject({
      max: 4,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 0,
      keepAlive: false,
      keepAliveInitialDelayMillis: 2000,
      statement_timeout: 15_000,
      query_timeout: 20_000,
    });
    expect(warnings).toEqual([]);
  });

  test("should build the URL from the DATABASE_* parts when DATABASE_URL is not set", () => {
    const { config } = buildPoolConfig({ DATABASE_HOST: "pg", DATABASE_NAME: "ovr" });

    expect(config.connectionString).toBe("postgresql://postgres:postgres@pg:5432/ovr");
  });

  test("should turn the timeouts off when they are 0", () => {
    const { config, settings } = buildPoolConfig({
      DATABASE_URL: URL,
      DATABASE_STATEMENT_TIMEOUT_MS: "0",
      DATABASE_QUERY_TIMEOUT_MS: "0",
    });

    expect(settings).toMatchObject({ statementTimeoutMs: 0, queryTimeoutMs: 0 });
    expect(config.statement_timeout).toBeUndefined();
    expect(config.query_timeout).toBeUndefined();
  });

  test.each([
    ["DATABASE_POOL_MAX", "0"],
    ["DATABASE_POOL_MAX", "lots"],
    ["DATABASE_POOL_CONNECTION_TIMEOUT_MS", "-1"],
    ["DATABASE_POOL_CONNECTION_TIMEOUT_MS", "1.5"],
    ["DATABASE_POOL_KEEPALIVE", "maybe"],
  ])("should warn and use the default when %s is %s", (name, value) => {
    const { settings, warnings } = buildPoolConfig({ DATABASE_URL: URL, [name]: value });

    expect(settings).toEqual(DEFAULT_POOL_SETTINGS);
    expect(warnings).toEqual([expect.stringContaining(name)]);
  });

  test("should ignore blank values", () => {
    const { settings, warnings } = buildPoolConfig({
      DATABASE_URL: URL,
      DATABASE_POOL_MAX: "",
      DATABASE_STATEMENT_TIMEOUT_MS: " ",
    });

    expect(settings).toEqual(DEFAULT_POOL_SETTINGS);
    expect(warnings).toEqual([]);
  });

  test("should warn when the query timeout is not longer than the statement timeout", () => {
    const { warnings } = buildPoolConfig({
      DATABASE_URL: URL,
      DATABASE_STATEMENT_TIMEOUT_MS: "30000",
      DATABASE_QUERY_TIMEOUT_MS: "30000",
    });

    expect(warnings).toEqual([expect.stringContaining("should be longer than the statement")]);
  });

  test("should report timeouts from the URL, which pg prefers over the environment", () => {
    const url = `${URL}?sslmode=require&statement_timeout=5000&query_timeout=4000`;
    const { config, settings, warnings } = buildPoolConfig({
      DATABASE_URL: url,
      DATABASE_STATEMENT_TIMEOUT_MS: "1000",
    });

    expect(config.connectionString).toBe(url);
    expect(settings).toMatchObject({ statementTimeoutMs: 5000, queryTimeoutMs: 4000 });
    expect(warnings).toHaveLength(1);
  });

  test("should never put the connection string in a warning", () => {
    const { warnings } = buildPoolConfig({
      DATABASE_URL: `${URL}?statement_timeout=9000&query_timeout=1000`,
      DATABASE_POOL_MAX: "x",
    });

    expect(warnings.join("\n")).not.toContain("secret");
  });
});
