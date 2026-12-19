import {
  index,
  pgEnum,
  pgTable,
  text,
  uuid,
  varchar,
  integer,
  jsonb,
  boolean,
} from "drizzle-orm/pg-core";
import { customType } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm/relations";
import { sql } from "drizzle-orm/sql";
import { v7 as uuidv7 } from "uuid";

import { organization, user } from "./auth";

export const utcTimestamp = customType<{
  data: string;
  driverData: string;
}>({
  dataType: () => "timestamp",
  fromDriver: (value: string): string => value.replace(" ", "T") + "Z",
});

// How a diff image marks what changed: every differing pixel (exact), or each element that
// changed (smart).
export const diffHighlightEnum = pgEnum("diff_highlight", ["exact", "smart"]);

export type DiffHighlight = (typeof diffHighlightEnum.enumValues)[number];

export const projects = pgTable(
  "projects",
  {
    id: uuid().primaryKey().$defaultFn(uuidv7),
    name: varchar({ length: 255 }).notNull(),
    description: varchar({ length: 511 }),
    gitMainBranch: varchar("git_main_branch", { length: 255 }).notNull(),
    requiredReviewerCount: integer("required_reviewer_count").notNull().default(1),
    organizationId: text("organization_id")
      .references(() => organization.id, { onDelete: "cascade" })
      .notNull(),
    creatorId: text("creator_id").references(() => user.id, { onDelete: "set null" }),
    retentionDays: integer("retention_days").notNull().default(90),
    reloadBetweenSnapshots: boolean("reload_between_snapshots").notNull().default(true),
    combinedStatusCheck: boolean("combined_status_check").notNull().default(false),
    diffHighlight: diffHighlightEnum("diff_highlight").notNull().default("exact"),
    totalBuildsCount: integer("total_builds_count").notNull().default(0),
    flakyScannedAt: utcTimestamp("flaky_scanned_at"),
    createdAt: utcTimestamp("created_at")
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [
    index("projects_organizationId_idx").on(table.organizationId).concurrently(),
    index("projects_creatorId_idx").on(table.creatorId).concurrently(),
  ],
);

export const projectsRelations = relations(projects, ({ one }) => ({
  creator: one(user, {
    fields: [projects.creatorId],
    references: [user.id],
  }),
}));

export type SettingKey = "flaky_detection" | "announcement_banner";

export const settings = pgTable("settings", {
  key: text().$type<SettingKey>().primaryKey(),
  value: jsonb().$type<Record<string, unknown>>().notNull(),
  updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
  updatedAt: utcTimestamp("updated_at")
    .default(sql`now()`)
    .notNull(),
});

export type JobName = "flaky_detection";

export const jobState = pgTable("job_state", {
  job: text().$type<JobName>().primaryKey(),
  lastRunAt: utcTimestamp("last_run_at").notNull(),
});

/** @deprecated Replaced by `settings` and `job_state`, and dropped in a later release. */
export const jobSettings = pgTable("job_settings", {
  job: text().$type<JobName>().primaryKey(),
  settings: jsonb().$type<Record<string, unknown>>().notNull(),
  updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
  updatedAt: utcTimestamp("updated_at")
    .default(sql`now()`)
    .notNull(),
  lastRunAt: utcTimestamp("last_run_at"),
});
