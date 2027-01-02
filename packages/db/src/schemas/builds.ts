import { relations } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  text,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm/sql";
import { v7 as uuidv7 } from "uuid";

import { organization, user } from "./auth";
import { diffHighlightEnum, projects, utcTimestamp } from "./schemas";

export const buildProcessingStatusEnum = pgEnum("build_processing_status", [
  "queued",
  "processing",
  "success",
  "error",
  "canceled",
]);

export type BuildProcessingStatus = (typeof buildProcessingStatusEnum.enumValues)[number];

export const buildReviewStatusEnum = pgEnum("build_review_status", [
  "not_required",
  "unchanged",
  "auto_approved",
  "needs_review",
  "approved",
  "rejected",
]);

export type BuildReviewStatus = (typeof buildReviewStatusEnum.enumValues)[number];

export const snapshotStatusEnum = pgEnum("snapshot_status", [
  "queued",
  "processing",
  "success",
  "error",
  "canceled",
  "skipped",
]);

export type SnapshotStatus = (typeof snapshotStatusEnum.enumValues)[number];

export const snapshotQueuedReasonEnum = pgEnum("snapshot_queued_reason", ["parent_build_pending"]);

export const snapshotThroughputStatusEnum = pgEnum("snapshot_throughput_status", [
  "queued",
  "processing",
  "unchanged",
  "auto_approved",
  "needs_review",
  "error",
  "canceled",
  "skipped",
]);

export type SnapshotThroughputStatus = (typeof snapshotThroughputStatusEnum.enumValues)[number];

export const diffProcessingStatusEnum = pgEnum("diff_processing_status", [
  "pending",
  "success",
  "error",
  "canceled",
]);

export type DiffProcessingStatus = (typeof diffProcessingStatusEnum.enumValues)[number];

export const diffReviewStatusEnum = pgEnum("diff_review_status", [
  "not_required",
  "unchanged",
  "auto_approved",
  "needs_review",
  "approved",
  "rejected",
]);

export type DiffReviewStatus = (typeof diffReviewStatusEnum.enumValues)[number];

export const diffReviewVoteEnum = pgEnum("diff_review_vote", ["approve", "reject"]);

export type DiffReviewVote = (typeof diffReviewVoteEnum.enumValues)[number];

export const captureModeEnum = pgEnum("capture_mode", ["worker"]);

export type CaptureMode = (typeof captureModeEnum.enumValues)[number];

export const buildTypeEnum = pgEnum("build_type", ["storybook"]);

export type BuildType = (typeof buildTypeEnum.enumValues)[number];

export const screenshotStabilityEnum = pgEnum("screenshot_stability", ["auto", "always", "off"]);

export type ScreenshotStability = (typeof screenshotStabilityEnum.enumValues)[number];

export const stackedBuildStatusEnum = pgEnum("stacked_build_status", [
  "waiting",
  "releasing",
  "resolved",
]);

export type StackedBuildStatus = (typeof stackedBuildStatusEnum.enumValues)[number];

export const stackedBuildFallbackReasonEnum = pgEnum("stacked_build_fallback_reason", [
  "ref_not_found",
  "not_stacked",
  "build_failed",
  "timed_out",
  "not_built",
]);

export type StackedBuildFallbackReason = (typeof stackedBuildFallbackReasonEnum.enumValues)[number];

export const snapshotRetryResultEnum = pgEnum("snapshot_retry_result", [
  // Matched the first image, so the change is real.
  "reproduced",
  // Matched the baseline, so the first image was a flake.
  "flaked",
  // The first image matches the baseline now that the baseline's own flake was corrected.
  "baseline_flaked",
  // Matched neither.
  "unstable",
  // Couldn't be taken, rendered or compared.
  "failed",
]);

export type SnapshotRetryResult = (typeof snapshotRetryResultEnum.enumValues)[number];

export const builds = pgTable(
  "builds",
  {
    id: uuid().primaryKey().$defaultFn(uuidv7),
    projectId: uuid("project_id")
      .references(() => projects.id, { onDelete: "cascade" })
      .notNull(),
    branch: varchar({ length: 255 }).notNull(),
    commitSha: varchar("commit_sha", { length: 64 }).notNull(),
    pullRequestNumber: integer("pull_request_number"),
    // The main-branch build at this build's merge base. Purging it doesn't wait on this
    // build: it's set to null, and the build compares against the latest baselines instead.
    baseBuildId: uuid("base_build_id").references((): AnyPgColumn => builds.id, {
      onDelete: "set null",
    }),
    name: varchar({ length: 255 }),
    author: varchar({ length: 255 }),
    processingStatus: buildProcessingStatusEnum("processing_status").notNull().default("queued"),
    reviewStatus: buildReviewStatusEnum("review_status").notNull().default("not_required"),
    errorMessage: text("error_message"),
    captureMode: captureModeEnum("capture_mode").notNull().default("worker"),
    buildType: buildTypeEnum("build_type").notNull().default("storybook"),
    combinedStatusCheck: boolean("combined_status_check").notNull().default(false),
    artifactPath: text("artifact_path").notNull(),
    createdAt: utcTimestamp("created_at")
      .default(sql`now()`)
      .notNull(),
    // Set once on the first run; rebuilding snapshots keeps the original timings.
    startedAt: utcTimestamp("started_at"),
    completedAt: utcTimestamp("completed_at"),
    updatedAt: utcTimestamp("updated_at")
      .default(sql`now()`)
      .$onUpdate(() => sql`now()`)
      .notNull(),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    // Unused. Upload tokens, which set it, were removed. It stays because releases before that
    // still write it, and dropping it would break them while a deploy rolls out.
    uploaderFingerprint: text("uploader_fingerprint"),
    canceledBy: text("canceled_by").references(() => user.id, { onDelete: "set null" }),
  },
  (table) => [
    index("builds_projectId_createdAt_id_idx").on(table.projectId, table.createdAt, table.id),
    index("builds_projectId_branch_createdAt_id_idx").on(
      table.projectId,
      table.branch,
      table.createdAt,
      table.id,
    ),
    index("builds_createdBy_idx").on(table.createdBy).concurrently(),
    index("builds_canceledBy_idx").on(table.canceledBy).concurrently(),
    index("builds_baseBuildId_idx").on(table.baseBuildId).concurrently(),
    index("builds_commitSha_idx").on(table.commitSha).concurrently(),
    // Stays small as finished builds accumulate.
    index("builds_inProgress_createdAt_idx")
      .on(table.createdAt)
      .where(sql`${table.processingStatus} in ('queued', 'processing')`)
      .concurrently(),
  ],
);

export type BuildExtractDefaultTarget = { id: string; title: string; name: string; file?: string };

export type BuildExtractDefaultViewport = {
  name?: string;
  browser: string;
  viewportWidth: number;
  viewportHeight?: number;
  default?: boolean;
};

export const buildExtractDefaults = pgTable("build_extract_defaults", {
  buildId: uuid("build_id")
    .primaryKey()
    .references(() => builds.id, { onDelete: "cascade" }),
  targets: jsonb().$type<BuildExtractDefaultTarget[]>().notNull(),
  viewports: jsonb().$type<BuildExtractDefaultViewport[]>().notNull(),
  diffThreshold: numeric("diff_threshold", { mode: "number", precision: 3, scale: 2 }).notNull(),
  diffHighlight: diffHighlightEnum("diff_highlight"),
  waitForTimeout: integer("wait_for_timeout").notNull().default(0),
  screenshotStability: screenshotStabilityEnum("screenshot_stability").notNull().default("auto"),
  reducedMotion: boolean("reduced_motion").notNull().default(false),
  deviceScaleFactor: numeric("device_scale_factor", { mode: "number", precision: 3, scale: 2 })
    .notNull()
    .default(1),
  externalRequestAllowlist: jsonb("external_request_allowlist").$type<string[]>(),
  unaffectedTargetIds: jsonb("unaffected_target_ids").$type<string[]>().notNull().default([]),
  createdAt: utcTimestamp("created_at")
    .default(sql`now()`)
    .notNull(),
});

// One row per build whose pull request merges into a branch other than the main branch.
export const stackedBuilds = pgTable(
  "stacked_builds",
  {
    buildId: uuid("build_id")
      .primaryKey()
      .references(() => builds.id, { onDelete: "cascade" }),
    baseBranch: varchar("base_branch", { length: 255 }).notNull(),
    // Nearest first. Null when the uploader couldn't find the base branch.
    baseCommitShas: jsonb("base_commit_shas").$type<string[]>(),
    // Unaffected since the nearest base commit. Null when the uploader didn't work them out.
    unaffectedSinceParentTargetIds: jsonb("unaffected_since_parent_target_ids").$type<string[]>(),
    // Diffs aren't queued while waiting, and are queued while releasing.
    status: stackedBuildStatusEnum().notNull().default("waiting"),
    // Set when the build is compared against the main branch instead of its base branch.
    fallbackReason: stackedBuildFallbackReasonEnum("fallback_reason"),
    parentBuildId: uuid("parent_build_id").references(() => builds.id, {
      onDelete: "set null",
    }),
    createdAt: utcTimestamp("created_at")
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [index("stacked_builds_parentBuildId_idx").on(table.parentBuildId)],
);

export const storageOutbox = pgTable(
  "storage_outbox",
  {
    id: uuid().primaryKey().$defaultFn(uuidv7),
    projectId: uuid("project_id").notNull(),
    buildId: uuid("build_id").notNull(),
    prefix: text().notNull(),
    createdAt: utcTimestamp("created_at")
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [index("storage_outbox_projectId_idx").on(table.projectId)],
);

export const snapshots = pgTable(
  "snapshots",
  {
    id: uuid().primaryKey().$defaultFn(uuidv7),
    buildId: uuid("build_id")
      .references(() => builds.id, { onDelete: "cascade" })
      .notNull(),
    browser: varchar({ length: 50 }).notNull().default("chromium"),
    viewportWidth: integer("viewport_width").notNull().default(1280),
    // 0 means "auto/full-page height" — no fixed viewport height was requested.
    viewportHeight: integer("viewport_height").notNull().default(0),
    viewportName: varchar("viewport_name", { length: 255 }).notNull(),
    targetId: varchar("target_id", { length: 255 }).notNull(),
    targetTitle: varchar("target_title", { length: 255 }).notNull().default(""),
    targetName: varchar("target_name", { length: 255 }).notNull().default(""),
    targetFile: text("target_file"),
    status: snapshotStatusEnum().notNull().default("queued"),
    // Null when the snapshot is only waiting for a worker.
    queuedReason: snapshotQueuedReasonEnum("queued_reason"),
    captureAttempt: integer("capture_attempt").notNull().default(1),
    imagePath: text("image_path"),
    imageHash: varchar("image_hash", { length: 64 }),
    imageWidth: integer("image_width"),
    imageHeight: integer("image_height"),
    variantId: uuid("variant_id").references((): AnyPgColumn => snapshotVariants.id, {
      onDelete: "set null",
    }),
    baselineSnapshotId: uuid("baseline_snapshot_id").references((): AnyPgColumn => snapshots.id, {
      onDelete: "set null",
    }),
    hasRenderError: boolean("has_render_error").notNull().default(false),
    hasUncaughtPageError: boolean("has_uncaught_page_error").notNull().default(false),
    errorMessage: text("error_message"),
    diffThreshold: numeric("diff_threshold", { mode: "number", precision: 3, scale: 2 })
      .notNull()
      .default(0.05),
    diffHighlight: diffHighlightEnum("diff_highlight"),
    waitForTimeout: integer("wait_for_timeout").notNull().default(0),
    screenshotStability: screenshotStabilityEnum("screenshot_stability").notNull().default("auto"),
    reducedMotion: boolean("reduced_motion").notNull().default(false),
    deviceScaleFactor: numeric("device_scale_factor", { mode: "number", precision: 3, scale: 2 })
      .notNull()
      .default(1),
    // null means external requests aren't blocked.
    externalRequestAllowlist: jsonb("external_request_allowlist").$type<string[]>(),
    queuedAt: utcTimestamp("queued_at").default(sql`now()`),
    startedAt: utcTimestamp("started_at"),
    completedAt: utcTimestamp("completed_at"),
    captureDurationMs: integer("capture_duration_ms"),
    updatedAt: utcTimestamp("updated_at")
      .default(sql`now()`)
      .$onUpdate(() => sql`now()`)
      .notNull(),
  },
  (table) => [
    index("snapshots_buildId_captureDurationMs_idx")
      .on(table.buildId, table.captureDurationMs)
      .concurrently(),
    index("snapshots_variantId_idx").on(table.variantId),
    index("snapshots_baselineSnapshotId_idx").on(table.baselineSnapshotId).concurrently(),
    index("snapshots_browser_viewport_target_buildId_idx").on(
      table.browser,
      table.viewportWidth,
      table.viewportHeight,
      table.targetId,
      table.buildId,
    ),
    index("snapshots_targetTitle_targetName_browser_viewportWidth_id_idx")
      .on(table.targetTitle, table.targetName, table.browser, table.viewportWidth, table.id)
      .concurrently(),
    index("snapshots_inFlight_buildId_idx")
      .on(table.buildId)
      .where(sql`${table.status} in ('queued', 'processing')`)
      .concurrently(),
  ],
);

// One row per changed snapshot that is taken a second time.
export const snapshotRetries = pgTable("snapshot_retries", {
  id: uuid().primaryKey().$defaultFn(uuidv7),
  snapshotId: uuid("snapshot_id")
    .references(() => snapshots.id, { onDelete: "cascade" })
    .notNull()
    .unique(),
  // Null until the retry is taken and compared.
  result: snapshotRetryResultEnum(),
  // The image the snapshot doesn't use: the retry's, or the first one when the retry replaced it.
  imagePath: text("image_path"),
  createdAt: utcTimestamp("created_at")
    .default(sql`now()`)
    .notNull(),
});

export const buildSnapshotCounts = pgTable(
  "build_snapshot_counts",
  {
    buildId: uuid("build_id")
      .references(() => builds.id, { onDelete: "cascade" })
      .notNull(),
    status: snapshotThroughputStatusEnum().notNull(),
    count: integer().notNull(),
  },
  (table) => [primaryKey({ columns: [table.buildId, table.status] })],
);

export const buildCaptureDurations = pgTable(
  "build_capture_durations",
  {
    buildId: uuid("build_id")
      .references(() => builds.id, { onDelete: "cascade" })
      .notNull(),
    durationMs: integer("duration_ms").notNull(),
    count: integer().notNull(),
  },
  (table) => [primaryKey({ columns: [table.buildId, table.durationMs] })],
);

export const buildMedianCaptureDurations = pgTable(
  "build_median_capture_durations",
  {
    buildId: uuid("build_id")
      .references(() => builds.id, { onDelete: "cascade" })
      .notNull(),
    browser: varchar({ length: 50 }).notNull(),
    viewportWidth: integer("viewport_width").notNull(),
    viewportHeight: integer("viewport_height").notNull(),
    captureDurationMs: integer("capture_duration_ms").notNull(),
  },
  (table) => [
    primaryKey({
      name: "build_median_capture_durations_pk",
      columns: [table.buildId, table.browser, table.viewportWidth, table.viewportHeight],
    }),
  ],
);

export const dailyCaptureDurations = pgTable(
  "daily_capture_durations",
  {
    organizationId: text("organization_id")
      .references(() => organization.id, { onDelete: "cascade" })
      .notNull(),
    day: date().notNull(),
    durationMs: integer("duration_ms").notNull(),
    count: integer().notNull(),
  },
  (table) => [primaryKey({ columns: [table.organizationId, table.day, table.durationMs] })],
);

export const snapshotVariants = pgTable(
  "snapshot_variants",
  {
    id: uuid().primaryKey().$defaultFn(uuidv7),
    projectId: uuid("project_id")
      .references(() => projects.id, { onDelete: "cascade" })
      .notNull(),
    browser: varchar({ length: 50 }).notNull(),
    viewportWidth: integer("viewport_width").notNull(),
    viewportHeight: integer("viewport_height").notNull(),
    targetId: varchar("target_id", { length: 255 }).notNull(),
    snapshotId: uuid("snapshot_id")
      .references(() => snapshots.id, { onDelete: "cascade" })
      .notNull(),
    imageHash: varchar("image_hash", { length: 64 }),
    firstSeenAt: utcTimestamp("first_seen_at")
      .default(sql`now()`)
      .notNull(),
    lastSeenAt: utcTimestamp("last_seen_at")
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [
    index("snapshot_variants_project_browser_viewport_target_lastSeenAt_idx").on(
      table.projectId,
      table.browser,
      table.viewportWidth,
      table.viewportHeight,
      table.targetId,
      table.lastSeenAt,
    ),
    index("snapshot_variants_snapshotId_idx").on(table.snapshotId),
  ],
);

export const flakySnapshots = pgTable(
  "flaky_snapshots",
  {
    id: uuid().primaryKey().$defaultFn(uuidv7),
    projectId: uuid("project_id")
      .references(() => projects.id, { onDelete: "cascade" })
      .notNull(),
    browser: varchar({ length: 50 }).notNull(),
    viewportWidth: integer("viewport_width").notNull(),
    viewportHeight: integer("viewport_height").notNull(),
    targetId: varchar("target_id", { length: 255 }).notNull(),
    sampleCount: integer("sample_count").notNull(),
    changeCount: integer("change_count").notNull(),
    revertCount: integer("revert_count").notNull(),
    sameCommitMismatchCount: integer("same_commit_mismatch_count").notNull(),
    latestChangeSnapshotId: uuid("latest_change_snapshot_id").references(() => snapshots.id, {
      onDelete: "set null",
    }),
    evaluatedAt: utcTimestamp("evaluated_at")
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [
    uniqueIndex("flaky_snapshots_project_browser_viewport_target_uidx").on(
      table.projectId,
      table.browser,
      table.viewportWidth,
      table.viewportHeight,
      table.targetId,
    ),
    index("flaky_snapshots_latestChangeSnapshotId_idx")
      .on(table.latestChangeSnapshotId)
      .concurrently(),
  ],
);

export const snapshotLogs = pgTable(
  "snapshot_logs",
  {
    id: uuid().primaryKey().$defaultFn(uuidv7),
    snapshotId: uuid("snapshot_id")
      .references(() => snapshots.id, { onDelete: "cascade" })
      .notNull(),
    level: varchar({ length: 50 }).notNull(),
    message: text().notNull(),
    timestamp: utcTimestamp()
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [index("snapshot_logs_snapshotId_idx").on(table.snapshotId)],
);

export const diffs = pgTable(
  "diffs",
  {
    id: uuid().primaryKey().$defaultFn(uuidv7),
    snapshotId: uuid("snapshot_id")
      .references(() => snapshots.id, { onDelete: "cascade" })
      .notNull(),
    baselineSnapshotId: uuid("baseline_snapshot_id").references(() => snapshots.id, {
      onDelete: "set null",
    }),
    processingStatus: diffProcessingStatusEnum("processing_status").notNull().default("pending"),
    reviewStatus: diffReviewStatusEnum("review_status").notNull().default("not_required"),
    diffImagePath: text("diff_image_path"),
    baselineDiffImagePath: text("baseline_diff_image_path"),
    pixelDiffCount: integer("pixel_diff_count"),
    diffPercent: real("diff_percent"),
    updatedAt: utcTimestamp("updated_at")
      .default(sql`now()`)
      .$onUpdate(() => sql`now()`)
      .notNull(),
  },
  (table) => [
    uniqueIndex("diffs_snapshotId_uidx").on(table.snapshotId),
    index("diffs_baselineSnapshotId_idx").on(table.baselineSnapshotId).concurrently(),
    index("diffs_pending_snapshotId_idx")
      .on(table.snapshotId)
      .where(sql`${table.processingStatus} = 'pending'`)
      .concurrently(),
  ],
);

export const diffReviews = pgTable(
  "diff_reviews",
  {
    id: uuid().primaryKey().$defaultFn(uuidv7),
    diffId: uuid("diff_id")
      .references(() => diffs.id, { onDelete: "cascade" })
      .notNull(),
    reviewerId: text("reviewer_id")
      .references(() => user.id, { onDelete: "cascade" })
      .notNull(),
    vote: diffReviewVoteEnum().notNull(),
    reviewedAt: utcTimestamp("reviewed_at")
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [
    uniqueIndex("diff_reviews_diffId_reviewerId_uidx").on(table.diffId, table.reviewerId),
    index("diff_reviews_reviewerId_idx").on(table.reviewerId).concurrently(),
  ],
);

export const diffReviewsRelations = relations(diffReviews, ({ one }) => ({
  reviewer: one(user, {
    fields: [diffReviews.reviewerId],
    references: [user.id],
  }),
}));

export const baselines = pgTable(
  "baselines",
  {
    id: uuid().primaryKey().$defaultFn(uuidv7),
    projectId: uuid("project_id")
      .references(() => projects.id, { onDelete: "cascade" })
      .notNull(),
    browser: varchar({ length: 50 }).notNull().default("chromium"),
    viewportWidth: integer("viewport_width").notNull().default(1280),
    viewportHeight: integer("viewport_height").notNull().default(0),
    targetId: varchar("target_id", { length: 255 }).notNull(),
    snapshotId: uuid("snapshot_id")
      .references(() => snapshots.id)
      .notNull(),
    approvedAt: utcTimestamp("approved_at")
      .default(sql`now()`)
      .notNull(),
    approvedBy: text("approved_by").references(() => user.id, { onDelete: "set null" }),
  },
  (table) => [
    uniqueIndex("baselines_project_browser_viewport_target_uidx").on(
      table.projectId,
      table.browser,
      table.viewportWidth,
      table.viewportHeight,
      table.targetId,
    ),
    index("baselines_snapshotId_idx").on(table.snapshotId),
    index("baselines_approvedBy_idx").on(table.approvedBy).concurrently(),
  ],
);

// One row each time a main-branch build changes a baseline, so a branch can be compared
// against main as it was at its merge base. Unchanged targets write nothing, and each row
// is purged with the build that made the change.
export const baselineRevisions = pgTable(
  "baseline_revisions",
  {
    id: uuid().primaryKey().$defaultFn(uuidv7),
    projectId: uuid("project_id")
      .references(() => projects.id, { onDelete: "cascade" })
      .notNull(),
    browser: varchar({ length: 50 }).notNull(),
    viewportWidth: integer("viewport_width").notNull(),
    viewportHeight: integer("viewport_height").notNull(),
    targetId: varchar("target_id", { length: 255 }).notNull(),
    buildId: uuid("build_id")
      .references(() => builds.id, { onDelete: "cascade" })
      .notNull(),
    // The baseline this change replaced. Null when the target was new, or once that snapshot
    // is purged; replacedExisting tells the two apart.
    previousSnapshotId: uuid("previous_snapshot_id").references(() => snapshots.id, {
      onDelete: "set null",
    }),
    replacedExisting: boolean("replaced_existing").notNull(),
    // The changing build's createdAt, so revisions order the same way baselines are promoted.
    createdAt: utcTimestamp("created_at").notNull(),
  },
  (table) => [
    index("baseline_revisions_project_viewport_target_createdAt_idx").on(
      table.projectId,
      table.browser,
      table.viewportWidth,
      table.viewportHeight,
      table.targetId,
      table.createdAt,
    ),
    index("baseline_revisions_buildId_idx").on(table.buildId),
    index("baseline_revisions_previousSnapshotId_idx").on(table.previousSnapshotId),
  ],
);
