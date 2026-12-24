import type { StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { PostgreSqlContainer } from "@testcontainers/postgresql";

import { runMigrations } from "./src/migrate";

let container: StartedPostgreSqlContainer;

export const setup = async () => {
  container = await new PostgreSqlContainer("postgres:16-alpine")
    .withCommand(["postgres", "-c", "fsync=off"])
    .start();
  process.env.DATABASE_URL = container.getConnectionUri();
  await runMigrations(process.env.DATABASE_URL);
};

export const teardown = async () => {
  await container?.stop();
};
