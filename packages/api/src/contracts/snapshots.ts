import { oc } from "@orpc/contract";
import { z } from "zod";

import { snapshotDisplayStatusSchema } from "./builds";
import { baselineSnapshotSchema } from "./diffs";

export const MAX_REBUILD_SNAPSHOTS = 100;

export const snapshotLogSchema = z.object({
  id: z.uuidv7(),
  level: z.string().min(1),
  message: z.string(),
  timestamp: z.string().nonempty(),
});

export const snapshotFlagSchema = z.enum(["flaky", "warning", "new"]).meta({
  description:
    "flaky: the snapshot changes between builds without a code change, or changed when it was retried; warning: the page threw an uncaught error; new: the snapshot is new, with no baseline to compare it against",
});

export type SnapshotFlag = z.infer<typeof snapshotFlagSchema>;

export const flakyDetectionSchema = z.object({
  sampleCount: z
    .number()
    .int()
    .nonnegative()
    .meta({ description: "Recent builds that captured this snapshot" }),
  changeCount: z
    .number()
    .int()
    .nonnegative()
    .meta({ description: "Times the screenshot changed from one build to the next" }),
  revertCount: z.number().int().nonnegative().meta({
    description: "Times the screenshot changed back to an earlier image",
  }),
  sameCommitMismatchCount: z
    .number()
    .int()
    .nonnegative()
    .meta({ description: "Times the same code produced different screenshots" }),
});

export const flakyRetrySchema = z.object({
  result: z.enum(["flaked", "unstable"]).meta({
    description:
      "flaked: it changed, then matched its baseline; unstable: it kept looking different",
  }),
});

export type FlakyRetry = z.infer<typeof flakyRetrySchema>;

export const flakyFlagDetailSchema = z.object({
  flag: z.literal("flaky"),
  detection: flakyDetectionSchema.nullable().meta({
    description: "Null when flaky detection didn't flag the snapshot",
  }),
  retry: flakyRetrySchema.nullable().meta({
    description: "Null when the snapshot wasn't retried, or didn't change when it was",
  }),
  matchesEarlierVariant: z.boolean().meta({
    description: "Always false",
    deprecated: true,
  }),
});

export const warningFlagDetailSchema = z.object({
  flag: z.literal("warning"),
});

export const snapshotFlagDetailSchema = z.discriminatedUnion("flag", [
  flakyFlagDetailSchema,
  warningFlagDetailSchema,
]);

export type SnapshotFlagDetail = z.infer<typeof snapshotFlagDetailSchema>;

export const snapshotSchema = z.object({
  id: z.uuidv7(),
  buildId: z.uuidv7(),
  project: z.object({ id: z.uuidv7(), name: z.string() }),
  browser: z.string().min(1),
  viewportWidth: z.number().int(),
  viewportHeight: z.number().int().nullable(),
  viewportName: z.string().min(1),
  deviceScaleFactor: z.number().meta({
    description: "Image pixels per CSS pixel the snapshot was captured at",
  }),
  targetId: z.string().min(1),
  targetName: z.string(),
  targetTitle: z.string(),
  fileUrl: z.string().nullable().meta({
    description:
      "Link to the snapshot's code at the build's commit, or null if the project has no git integration or the upload didn't include its file",
  }),
  imagePath: z.string().nullable(),
  imageWidth: z.number().int().nullable().meta({
    description: "Width of the snapshot's image in pixels, or null if it has no image",
  }),
  imageHeight: z.number().int().nullable().meta({
    description: "Height of the snapshot's image in pixels, or null if it has no image",
  }),
  status: snapshotDisplayStatusSchema,
  hasUncaughtPageError: z.boolean().meta({ deprecated: true }),
  isFlaky: z.boolean().meta({ deprecated: true }),
  isNew: z.boolean().meta({
    description: "Whether the snapshot is new, with no baseline to compare it against",
  }),
  flags: z.array(snapshotFlagDetailSchema),
  errorMessage: z.string().nullable(),
  isRebuildable: z.boolean(),
  isReviewable: z.boolean(),
  errorLogs: z.array(snapshotLogSchema),
  queuedMs: z.number().int().nullable(),
  processingMs: z.number().int().nullable(),
  captureDurationMs: z.number().int().nonnegative().nullable().meta({
    description: "How long the snapshot took, or null if it wasn't recorded",
  }),
});

export type SnapshotSchema = z.infer<typeof snapshotSchema>;

export const getOneInputSchema = z.object({ snapshotId: z.uuidv7() });

export const getOneOutputSchema = z.object({ snapshot: snapshotSchema });

export const getOneContract = oc.input(getOneInputSchema).output(getOneOutputSchema);

export const getBaselineInputSchema = z.object({ snapshotId: z.uuidv7() });

export const getBaselineOutputSchema = z.object({
  baseline: baselineSnapshotSchema.nullable().meta({
    description:
      "The baseline this snapshot was compared against, or the project's baseline for the same story, browser, and viewport when it was not compared",
  }),
});

export const getBaselineContract = oc.input(getBaselineInputSchema).output(getBaselineOutputSchema);

export const buildSnapshotSchema = z.object({
  id: z.uuidv7(),
  buildId: z.uuidv7(),
  project: z.object({ id: z.uuidv7(), name: z.string().min(1) }),
  targetId: z.string().min(1),
  targetTitle: z.string().min(1),
  targetName: z.string().min(1),
  status: snapshotDisplayStatusSchema,
  imagePath: z.string().nullable(),
  baselineImagePath: z.string().nullable().meta({
    description:
      "The image of the baseline this snapshot was compared against or, when skipped, the baseline it keeps",
  }),
  diffId: z.uuidv7().nullable(),
  diffImagePath: z.string().nullable().meta({
    description: "Overlay for the new image, tinting what was added or changed",
  }),
  baselineDiffImagePath: z.string().nullable().meta({
    description: "Overlay for the baseline, tinting what was removed or changed",
  }),
  diffPercent: z.number().nullable(),
  browser: z.string().min(1),
  viewportWidth: z.number().int(),
  viewportHeight: z.number().int().nullable(),
  viewportName: z.string().min(1),
  hasUncaughtPageError: z.boolean().meta({ deprecated: true }),
  isFlaky: z.boolean().meta({ deprecated: true }),
  flags: z.array(snapshotFlagSchema),
  processingMs: z.number().int().nullable(),
  captureDurationMs: z.number().int().nonnegative().nullable().meta({
    description: "How long the snapshot took, or null if it wasn't recorded",
  }),
});

export type BuildSnapshotSchema = z.infer<typeof buildSnapshotSchema>;

export const snapshotsCursorSchema = z.object({
  statusPriority: z.number().int().optional().meta({ description: "Set when sorting by status" }),
  captureDurationMs: z
    .number()
    .int()
    .nullish()
    .meta({ description: "Set when sorting by duration" }),
  targetTitle: z.string(),
  targetName: z.string(),
  browser: z.string(),
  viewportWidth: z.number().int(),
  id: z.uuidv7(),
});

export type SnapshotsCursor = z.infer<typeof snapshotsCursorSchema>;

export const snapshotFiltersSchema = z.object({
  statuses: z.array(snapshotDisplayStatusSchema).optional(),
  browsers: z.array(z.string()).optional(),
  viewports: z.array(z.string()).optional(),
  flags: z.array(snapshotFlagSchema).optional(),
  search: z.string().min(1).optional(),
});

export type SnapshotFiltersSchema = z.infer<typeof snapshotFiltersSchema>;

export const snapshotSortSchema = z.enum(["status", "name", "duration"]).meta({
  description:
    "status puts errors and snapshots awaiting review first; name sorts alphabetically by target title, target name, browser and viewport; duration puts the fastest snapshots first and those without a duration last in both directions",
});

export type SnapshotSort = z.infer<typeof snapshotSortSchema>;

export const snapshotSortDirectionSchema = z.enum(["asc", "desc"]);

export type SnapshotSortDirection = z.infer<typeof snapshotSortDirectionSchema>;

const snapshotOrderSchema = z.object({
  sort: snapshotSortSchema.default("status"),
  sortDirection: snapshotSortDirectionSchema.default("asc"),
});

const snapshotListFiltersSchema = snapshotFiltersSchema.extend({
  buildId: z.uuidv7().optional().meta({
    description: "Only this build's snapshots. Without it, each project's current baselines",
  }),
  projectIds: z
    .array(z.uuidv7())
    .optional()
    .meta({ description: "Only these projects' snapshots" }),
  baseline: z.boolean().optional().meta({
    description:
      "Only snapshots that are their project's current baseline for their target, browser and viewport. Always true without a buildId",
  }),
  ...snapshotOrderSchema.shape,
});

export const listInputSchema = snapshotListFiltersSchema.extend({
  limit: z.number().int().min(1).max(100).default(24),
  cursor: snapshotsCursorSchema.optional(),
});

export type ListInputSchema = z.infer<typeof listInputSchema>;

export const listOutputSchema = z.object({
  snapshots: z.array(buildSnapshotSchema),
  total: z.number().int().nonnegative(),
  nextCursor: snapshotsCursorSchema.nullable(),
});

export type ListOutputSchema = z.infer<typeof listOutputSchema>;

export const listContract = oc.input(listInputSchema).output(listOutputSchema);

export const listFlakyInputSchema = z.object({
  limit: z.number().int().min(1).max(100).default(24),
  cursor: snapshotsCursorSchema.optional(),
});

export type ListFlakyInputSchema = z.infer<typeof listFlakyInputSchema>;

export const listFlakyContract = oc.input(listFlakyInputSchema).output(listOutputSchema);

export const snapshotCountsSchema = z.object({
  unchanged: z.number().int().nonnegative(),
  auto_approved: z.number().int().nonnegative(),
  approved: z.number().int().nonnegative(),
  needs_review: z.number().int().nonnegative(),
  rejected: z.number().int().nonnegative(),
  error: z.number().int().nonnegative(),
  canceled: z.number().int().nonnegative(),
  skipped: z.number().int().nonnegative(),
  queued: z.number().int().nonnegative(),
  processing: z.number().int().nonnegative(),
});

export type SnapshotCountsSchema = z.infer<typeof snapshotCountsSchema>;

export const getCountsInputSchema = z.object({
  buildId: z.uuidv7(),
});

export const getCountsContract = oc.input(getCountsInputSchema).output(snapshotCountsSchema);

export const getAdjacentInputSchema = snapshotListFiltersSchema.extend({
  snapshotId: z.uuidv7(),
});

export const getAdjacentOutputSchema = z.object({
  prevSnapshotId: z.uuidv7().nullable(),
  nextSnapshotId: z.uuidv7().nullable(),
  position: z.number().int().positive().nullable(),
  total: z.number().int().positive().nullable(),
});

export type GetAdjacentOutputSchema = z.infer<typeof getAdjacentOutputSchema>;

export const getAdjacentContract = oc.input(getAdjacentInputSchema).output(getAdjacentOutputSchema);

export const listSnapshotFilterOptionsInputSchema = z.object({
  buildId: z.uuidv7().optional().meta({
    description: "Only this build's snapshots. Without it, each project's current baselines",
  }),
});

export const listStatusesOutputSchema = z.object({
  statuses: z.array(snapshotDisplayStatusSchema),
});

export const listStatusesContract = oc
  .input(listSnapshotFilterOptionsInputSchema)
  .output(listStatusesOutputSchema);

export const listBrowsersOutputSchema = z.object({
  browsers: z.array(z.string()),
});

export const listBrowsersContract = oc
  .input(listSnapshotFilterOptionsInputSchema)
  .output(listBrowsersOutputSchema);

export const listViewportsOutputSchema = z.object({
  viewports: z.array(z.string()),
});

export const listViewportsContract = oc
  .input(listSnapshotFilterOptionsInputSchema)
  .output(listViewportsOutputSchema);

export const listFlagsOutputSchema = z.object({
  flags: z.array(snapshotFlagSchema),
});

export const listFlagsContract = oc
  .input(listSnapshotFilterOptionsInputSchema)
  .output(listFlagsOutputSchema);

export const MAX_SNAPSHOT_HISTORY = 100;

export const snapshotHistoryEntrySchema = z.object({
  id: z.uuidv7(),
  buildId: z.uuidv7(),
  buildName: z.string().nullable(),
  commitSha: z.string().min(1),
  createdAt: z.string().nonempty(),
  status: snapshotDisplayStatusSchema,
  diffPercent: z.number().nullable(),
  variantId: z
    .uuidv7()
    .nullable()
    .meta({ description: "Snapshots with the same value have identical screenshots" }),
  imagePath: z.string().nullable(),
  flags: z.array(snapshotFlagSchema),
});

export type SnapshotHistoryEntrySchema = z.infer<typeof snapshotHistoryEntrySchema>;

export const snapshotHistoryCursorSchema = z.object({
  createdAt: z.string().nonempty(),
  buildId: z.uuidv7(),
  direction: z.enum(["next", "previous"]),
});

export type SnapshotHistoryCursor = z.infer<typeof snapshotHistoryCursorSchema>;

export const getHistoryInputSchema = z.object({
  snapshotId: z.uuidv7(),
  branch: z.string().min(1).optional(),
  limit: z.number().int().min(1).max(MAX_SNAPSHOT_HISTORY).default(30),
  cursor: snapshotHistoryCursorSchema.optional().meta({
    description:
      "nextCursor or previousCursor from an earlier page. Without it, the page starts at this snapshot",
  }),
  align: z.enum(["start", "center"]).default("start").meta({
    description:
      "Where this snapshot sits on the first page: start lists it and older builds, center splits the page between newer and older builds",
  }),
});

export const getHistoryOutputSchema = z.object({
  branch: z.string().min(1),
  snapshots: z.array(snapshotHistoryEntrySchema),
  nextCursor: snapshotHistoryCursorSchema
    .nullable()
    .meta({ description: "Cursor for older snapshots, or null on the oldest page" }),
  previousCursor: snapshotHistoryCursorSchema
    .nullable()
    .meta({ description: "Cursor for newer snapshots, or null on the newest page" }),
});

export type GetHistoryOutputSchema = z.infer<typeof getHistoryOutputSchema>;

export const getHistoryContract = oc.input(getHistoryInputSchema).output(getHistoryOutputSchema);

export const snapshotHistoryStatusSchema = snapshotDisplayStatusSchema.exclude([
  "canceled",
  "skipped",
  "queued",
  "processing",
]);

export type SnapshotHistoryStatus = z.infer<typeof snapshotHistoryStatusSchema>;

export const snapshotStatusHistoryEntrySchema = z.object({
  id: z.uuidv7(),
  buildId: z.uuidv7(),
  buildName: z.string().nullable(),
  commitSha: z.string().min(1),
  branch: z.string().min(1),
  isMainBranch: z.boolean(),
  createdAt: z.string().nonempty(),
  status: snapshotHistoryStatusSchema,
});

export type SnapshotStatusHistoryEntrySchema = z.infer<typeof snapshotStatusHistoryEntrySchema>;

export const snapshotHistoryAlignSchema = z.enum(["end", "center"]).default("end").meta({
  description:
    "Which builds to include: end takes the newest ones, center takes the ones around this snapshot when it is too old to be among the newest",
});

export type SnapshotHistoryAlign = z.infer<typeof snapshotHistoryAlignSchema>;

export const getStatusHistoryInputSchema = z.object({
  snapshotId: z.uuidv7(),
  align: snapshotHistoryAlignSchema,
});

export const getStatusHistoryOutputSchema = z.object({
  snapshots: z.array(snapshotStatusHistoryEntrySchema).meta({
    description: "This snapshot in recent builds on any branch, oldest first",
  }),
});

export type GetStatusHistoryOutputSchema = z.infer<typeof getStatusHistoryOutputSchema>;

export const getStatusHistoryContract = oc
  .input(getStatusHistoryInputSchema)
  .output(getStatusHistoryOutputSchema);

export const snapshotDurationHistoryEntrySchema = z.object({
  id: z.uuidv7(),
  buildId: z.uuidv7(),
  buildName: z.string().nullable(),
  commitSha: z.string().min(1),
  createdAt: z.string().nonempty(),
  captureDurationMs: z.number().int().nonnegative(),
  medianCaptureDurationMs: z.number().int().nonnegative().nullable().meta({
    description:
      "Median duration of the snapshots with the same browser and viewport in the latest main branch build up to this one, or null when it was not recorded",
  }),
});

export type SnapshotDurationHistoryEntrySchema = z.infer<typeof snapshotDurationHistoryEntrySchema>;

export const getDurationHistoryInputSchema = z.object({
  snapshotId: z.uuidv7(),
  align: snapshotHistoryAlignSchema,
});

export const getDurationHistoryOutputSchema = z.object({
  snapshots: z.array(snapshotDurationHistoryEntrySchema).meta({
    description: "How long this snapshot took in recent builds on any branch, oldest first",
  }),
});

export type GetDurationHistoryOutputSchema = z.infer<typeof getDurationHistoryOutputSchema>;

export const getDurationHistoryContract = oc
  .input(getDurationHistoryInputSchema)
  .output(getDurationHistoryOutputSchema);

export const rebuildInputSchema = z.object({
  buildId: z.uuidv7(),
  snapshotIds: z.array(z.uuidv7()).min(1).max(MAX_REBUILD_SNAPSHOTS),
});

export const rebuildOutputSchema = z.object({
  ok: z.literal(true),
});

export const rebuildContract = oc.input(rebuildInputSchema).output(rebuildOutputSchema);

export const snapshotThroughputStatusSchema = snapshotDisplayStatusSchema.exclude([
  "approved",
  "rejected",
]);

export type SnapshotThroughputStatus = z.infer<typeof snapshotThroughputStatusSchema>;

export const getThroughputOutputSchema = z.object({
  buckets: z.array(
    z.object({
      startsAt: z.iso.datetime(),
      endsAt: z.iso.datetime(),
      counts: z.array(
        z.object({ status: snapshotThroughputStatusSchema, count: z.number().int().positive() }),
      ),
    }),
  ),
});

export type GetThroughputOutputSchema = z.infer<typeof getThroughputOutputSchema>;

export const getThroughputContract = oc.output(getThroughputOutputSchema);

export const slowSnapshotSchema = z.object({
  id: z.uuidv7(),
  buildId: z.uuidv7(),
  project: z.object({ id: z.uuidv7(), name: z.string().min(1) }),
  targetTitle: z.string(),
  targetName: z.string(),
  browser: z.string().min(1),
  viewportWidth: z.number().int(),
  viewportName: z.string().min(1),
  captureDurationMs: z.number().int().nonnegative().meta({
    description: "How long the snapshot took in the latest build on the main branch",
  }),
  recentCaptureDurationsMs: z.array(z.number().int().nonnegative()).meta({
    description: "How long the snapshot took in recent builds on the main branch, oldest first",
  }),
});

export type SlowSnapshotSchema = z.infer<typeof slowSnapshotSchema>;

export const listSlowestOutputSchema = z.object({ snapshots: z.array(slowSnapshotSchema) });

export const listSlowestContract = oc.output(listSlowestOutputSchema);

export const captureDurationPercentilesSchema = z.object({
  p50: z.number().int().positive(),
  p90: z.number().int().positive(),
  p99: z.number().int().positive(),
});

export type CaptureDurationPercentiles = z.infer<typeof captureDurationPercentilesSchema>;

export const getCaptureDurationsOutputSchema = z.object({
  overall: captureDurationPercentilesSchema.nullable(),
  days: z.array(
    z.object({
      startsAt: z.iso.datetime(),
      percentiles: captureDurationPercentilesSchema.nullable(),
    }),
  ),
});

export type GetCaptureDurationsOutputSchema = z.infer<typeof getCaptureDurationsOutputSchema>;

export const getCaptureDurationsContract = oc.output(getCaptureDurationsOutputSchema);

export const contract = {
  getOne: getOneContract,
  getBaseline: getBaselineContract,
  list: listContract,
  listFlaky: listFlakyContract,
  listSlowest: listSlowestContract,
  getCounts: getCountsContract,
  getAdjacent: getAdjacentContract,
  getHistory: getHistoryContract,
  getStatusHistory: getStatusHistoryContract,
  getDurationHistory: getDurationHistoryContract,
  listStatuses: listStatusesContract,
  listBrowsers: listBrowsersContract,
  listViewports: listViewportsContract,
  listFlags: listFlagsContract,
  rebuild: rebuildContract,
  getThroughput: getThroughputContract,
  getCaptureDurations: getCaptureDurationsContract,
} as const;
