import {
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm/sql";
import { v7 as uuidv7 } from "uuid";

import { organization } from "./auth";
import { builds } from "./builds";
import { projects, utcTimestamp } from "./schemas";

export const gitProviderEnum = pgEnum("git_provider", ["github"]);

export type GitProvider = (typeof gitProviderEnum.enumValues)[number];

export const gitAuthTypeEnum = pgEnum("git_auth_type", ["token", "github_app"]);

export type GitAuthType = (typeof gitAuthTypeEnum.enumValues)[number];

export const gitStatusStateEnum = pgEnum("git_status_state", [
  "pending",
  "success",
  "failure",
  "error",
]);

export type GitStatusState = (typeof gitStatusStateEnum.enumValues)[number];

export const gitPublicationOutcomeEnum = pgEnum("git_publication_outcome", ["ok", "error"]);

export type GitPublicationOutcome = (typeof gitPublicationOutcomeEnum.enumValues)[number];

export const gitIntegrations = pgTable(
  "git_integrations",
  {
    id: uuid().primaryKey().$defaultFn(uuidv7),
    projectId: uuid("project_id")
      .references(() => projects.id, { onDelete: "cascade" })
      .notNull(),
    provider: gitProviderEnum().notNull(),
    repoIdentifier: varchar("repo_identifier", { length: 512 }).notNull(),
    authType: gitAuthTypeEnum("auth_type").notNull().default("token"),
    encryptedToken: text("encrypted_token"),
    statusChecksEnabled: boolean("status_checks_enabled").notNull().default(true),
    checkContext: varchar("check_context", { length: 255 }).notNull().default("ovr/visual-review"),
    createdAt: utcTimestamp("created_at")
      .default(sql`now()`)
      .notNull(),
    updatedAt: utcTimestamp("updated_at")
      .default(sql`now()`)
      .$onUpdate(() => sql`now()`)
      .notNull(),
  },
  (table) => [uniqueIndex("git_integrations_projectId_uidx").on(table.projectId)],
);

export const gitStatusPublications = pgTable(
  "git_status_publications",
  {
    id: uuid().primaryKey().$defaultFn(uuidv7),
    // Empty for a commit's combined status, which no single build owns.
    buildId: uuid("build_id").references(() => builds.id, { onDelete: "cascade" }),
    commitSha: varchar("commit_sha", { length: 64 }).notNull(),
    context: varchar({ length: 255 }).notNull(),
    state: gitStatusStateEnum().notNull(),
    outcome: gitPublicationOutcomeEnum().notNull(),
    httpStatus: integer("http_status"),
    error: text(),
    createdAt: utcTimestamp("created_at")
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [
    index("git_status_publications_buildId_createdAt_idx").on(table.buildId, table.createdAt),
  ],
);

// A commit CI has finished uploading builds for. Its combined status stays pending until then, so
// it can't pass while a project's build is still on its way.
export const commitFinalizations = pgTable(
  "commit_finalizations",
  {
    id: uuid().primaryKey().$defaultFn(uuidv7),
    organizationId: text("organization_id")
      .references(() => organization.id, { onDelete: "cascade" })
      .notNull(),
    commitSha: varchar("commit_sha", { length: 64 }).notNull(),
    finalizedAt: utcTimestamp("finalized_at")
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [
    uniqueIndex("commit_finalizations_organizationId_commitSha_uidx").on(
      table.organizationId,
      table.commitSha,
    ),
  ],
);
