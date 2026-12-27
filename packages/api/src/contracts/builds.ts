import { eventIterator, oc } from "@orpc/contract";
import { z } from "zod";

import {
  blockExternalRequestsSchema,
  diffHighlightSchema,
  reducedMotionSchema,
  screenshotStabilitySchema,
  deviceScaleFactorSchema,
} from "@ovr/storybook-compat/parameters";

export const buildProcessingStatusSchema = z.enum([
  "queued",
  "processing",
  "success",
  "error",
  "canceled",
]);

export type BuildProcessingStatus = z.infer<typeof buildProcessingStatusSchema>;

export const buildReviewStatusSchema = z.enum([
  "not_required",
  "unchanged",
  "auto_approved",
  "needs_review",
  "approved",
  "rejected",
]);

export type BuildReviewStatus = z.infer<typeof buildReviewStatusSchema>;

export const buildStatusSchema = z.enum([
  "queued",
  "processing",
  "needs_review",
  "unchanged",
  "auto_approved",
  "approved",
  "rejected",
  "error",
  "canceled",
]);

export type BuildStatus = z.infer<typeof buildStatusSchema>;

export const buildTypeSchema = z.enum(["media", "playwright", "storybook"]);

export type BuildType = z.infer<typeof buildTypeSchema>;

export const browserSchema = z.enum(["chromium", "firefox", "webkit"]);

export type Browser = z.infer<typeof browserSchema>;

export const viewportSchema = z.object({
  name: z.string().min(1),
  browser: browserSchema,
  viewportWidth: z.number().int().min(320).max(3840),
  viewportHeight: z.number().int().min(240).max(2160).optional(),
  default: z.boolean().optional(),
});

export type ViewportSchema = z.infer<typeof viewportSchema>;

export const targetSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  name: z.string().min(1),
});

export type TargetSchema = z.infer<typeof targetSchema>;

export const createBuildInputSchema = z.object({
  projectId: z.uuidv7().optional(),
  buildId: z.uuidv7().optional(),
  branch: z.string().min(1),
  commitSha: z.string().min(1),
  pullRequestNumber: z.number().int().positive().optional(),
  // The main-branch build at the merge base, from findAncestorBuild. Branch builds are
  // compared against main as it was at this build instead of main's latest.
  baseBuildId: z.uuidv7().optional(),
  name: z.string().min(1).optional(),
  author: z.string().min(1).optional(),
  buildType: buildTypeSchema.extract(["playwright", "storybook"]).optional(),
});

export type CreateBuildInputSchema = z.infer<typeof createBuildInputSchema>;

export const createBuildOutputSchema = z.object({
  buildId: z.string(),
  uploadUrl: z.string(),
  buildUrl: z.string(),
});

export const createBuildContract = oc.input(createBuildInputSchema).output(createBuildOutputSchema);

export const confirmUploadInputSchema = z.object({
  buildId: z.string(),
  targets: z.array(targetSchema),
  viewports: z
    .array(viewportSchema)
    .min(1)
    .refine(
      (viewports) => new Set(viewports.map((viewport) => viewport.name)).size === viewports.length,
      { error: "viewport names must be unique" },
    ),
  diffThreshold: z.number().min(0.01).max(1).optional(),
  diffHighlight: diffHighlightSchema.optional(),
  waitForTimeout: z.number().int().min(0).max(30_000).optional(),
  blockExternalRequests: blockExternalRequestsSchema.optional(),
  screenshotStability: screenshotStabilitySchema.optional(),
  reducedMotion: reducedMotionSchema.optional(),
  deviceScaleFactor: deviceScaleFactorSchema.optional(),
  unaffectedTargetIds: z.array(z.string().min(1)).optional(),
});

export type ConfirmUploadInputSchema = z.infer<typeof confirmUploadInputSchema>;

export const confirmUploadOutputSchema = z.object({
  ok: z.literal(true),
});

export const confirmUploadContract = oc
  .input(confirmUploadInputSchema)
  .output(confirmUploadOutputSchema);

export const MAX_REPLAY_ERROR_LENGTH = 10_000;

export const replaySchema = z
  .object({
    id: z.string().min(1).max(255),
    title: z.string().min(1).max(255),
    name: z.string().min(1).max(255),
    browser: z.string().min(1).max(50).optional().meta({
      description: "The browser the test ran in, or the name of its Playwright project",
    }),
    startedAt: z.iso.datetime().optional(),
    completedAt: z.iso.datetime().optional(),
    videoFile: z
      .string()
      .regex(/^[\w-]+\.webm$/)
      .optional(),
    imageFile: z
      .string()
      .regex(/^[\w-]+\.png$/)
      .optional(),
    traceFile: z
      .string()
      .regex(/^[\w-]+\.zip$/)
      .optional(),
    errorMessage: z.string().min(1).max(MAX_REPLAY_ERROR_LENGTH).optional().meta({
      description: "Why the test failed. Only a failed test can leave out its video",
    }),
  })
  .refine((replay) => replay.videoFile !== undefined || replay.errorMessage !== undefined, {
    error: "a replay of a test that passed needs a video",
  });

export type ReplaySchema = z.infer<typeof replaySchema>;

export const confirmPlaywrightUploadInputSchema = z.object({
  buildId: z.string(),
  replays: z
    .array(replaySchema)
    .min(1)
    .refine((replays) => new Set(replays.map((replay) => replay.id)).size === replays.length, {
      error: "replay ids must be unique",
    }),
});

export type ConfirmPlaywrightUploadInputSchema = z.infer<typeof confirmPlaywrightUploadInputSchema>;

export const confirmPlaywrightUploadContract = oc
  .input(confirmPlaywrightUploadInputSchema)
  .output(confirmUploadOutputSchema);

export const findAncestorBuildInputSchema = z.object({
  projectId: z.uuidv7().optional(),
  commitShas: z.array(z.string().min(1)).min(1).max(1000),
});

export const findAncestorBuildOutputSchema = z.object({
  build: z.object({ id: z.uuidv7(), commitSha: z.string().min(1) }).nullable(),
  // The project's main branch. Older servers leave it out.
  mainBranch: z.string().min(1).optional(),
});

export type FindAncestorBuildOutput = z.infer<typeof findAncestorBuildOutputSchema>;

export const findAncestorBuildContract = oc
  .input(findAncestorBuildInputSchema)
  .output(findAncestorBuildOutputSchema);

export const getBuildStatusInputSchema = z.object({
  buildId: z.string(),
});

export const getBuildStatusOutputSchema = z.object({
  status: buildStatusSchema,
  reviewUrl: z.string().optional(),
  errorMessage: z.string().optional(),
});

export type GetBuildStatusOutput = z.infer<typeof getBuildStatusOutputSchema>;

export const getBuildStatusContract = oc
  .input(getBuildStatusInputSchema)
  .output(getBuildStatusOutputSchema);

export const buildSchema = z.object({
  id: z.uuidv7(),
  project: z.object({
    id: z.uuidv7(),
    name: z.string().min(1),
  }),
  branch: z.string().min(1),
  commitSha: z.string().min(1),
  name: z.string().min(1).nullable(),
  author: z.string().min(1).nullable(),
  errorMessage: z.string().nullable(),
  status: buildStatusSchema,
  buildType: buildTypeSchema,
  createdAt: z.string().nonempty(),
  // Null until the build finishes, and for builds created before timings were recorded.
  queuedMs: z.number().int().nullable(),
  processingMs: z.number().int().nullable(),
  durationMs: z.number().int().nullable(),
  // The build's place among the builds of its project, branch and commit, starting at 1.
  runNumber: z.number().int().positive(),
});

export type BuildSchema = z.infer<typeof buildSchema>;

export const buildDetailSchema = buildSchema.extend({
  canceledBy: z.string().min(1).nullable(),
  isRebuildable: z.boolean(),
  isReviewable: z.boolean(),
  latestBuildId: z.uuidv7().nullable(),
  commitUrl: z.string().nullable(),
  branchUrl: z.string().nullable(),
  pullRequestNumber: z.number().int().positive().nullable(),
  pullRequestUrl: z.string().nullable(),
  // The project's main branch, which branch builds are compared against.
  mainBranch: z.string().min(1),
  mainBranchUrl: z.string().nullable(),
  // The main-branch build this branch build was compared against. Null for main-branch
  // builds, and for branch builds compared against the latest baselines.
  baseBuild: z.object({ id: z.uuidv7(), commitSha: z.string().min(1) }).nullable(),
});

export type BuildDetailSchema = z.infer<typeof buildDetailSchema>;

export const buildsCursorSchema = z.object({
  createdAt: z.string().nonempty(),
  id: z.uuidv7(),
});

export type BuildsCursor = z.infer<typeof buildsCursorSchema>;

export const listBuildsInputSchema = z.object({
  projectIds: z.array(z.uuidv7()).optional(),
  processingStatus: buildProcessingStatusSchema.optional(),
  reviewStatus: buildReviewStatusSchema.optional(),
  statuses: z.array(buildStatusSchema).optional(),
  branches: z.array(z.string()).optional(),
  commitShas: z.array(z.string()).optional(),
  authors: z.array(z.string()).optional(),
  search: z.string().optional(),
  sortDirection: z.enum(["asc", "desc"]).default("desc"),
  limit: z.number().int().min(1).max(100).default(20),
  cursor: buildsCursorSchema.optional(),
});

export type ListBuildsInputSchema = z.infer<typeof listBuildsInputSchema>;

export const listBuildsOutputSchema = z.object({
  builds: z.array(buildSchema),
  total: z.number().int().nonnegative(),
  nextCursor: buildsCursorSchema.nullable(),
});

export const listBuildsContract = oc
  .input(listBuildsInputSchema.optional())
  .output(listBuildsOutputSchema);

export const snapshotDisplayStatusSchema = z.enum([
  "unchanged",
  "auto_approved",
  "approved",
  "needs_review",
  "rejected",
  "error",
  "canceled",
  "skipped",
  "queued",
  "processing",
]);

export type SnapshotDisplayStatus = z.infer<typeof snapshotDisplayStatusSchema>;

export const getBuildInputSchema = z.object({
  buildId: z.uuidv7(),
});

export const getBuildOutputSchema = z.object({
  build: buildDetailSchema,
});

export const getBuildContract = oc.input(getBuildInputSchema).output(getBuildOutputSchema);

export const watchBuildStatusContract = oc
  .input(getBuildInputSchema)
  .output(eventIterator(getBuildStatusOutputSchema));

export const listBuildFilterOptionsInputSchema = z.object({
  projectId: z.uuidv7().optional(),
  search: z.string().optional(),
  limit: z.number().int().min(1).max(100).default(20),
});

export const listBranchesOutputSchema = z.object({
  branches: z.array(z.string()),
});

export const listBranchesContract = oc
  .input(listBuildFilterOptionsInputSchema)
  .output(listBranchesOutputSchema);

export const listAuthorsOutputSchema = z.object({
  authors: z.array(z.string()),
});

export const listAuthorsContract = oc
  .input(listBuildFilterOptionsInputSchema)
  .output(listAuthorsOutputSchema);

export const listCommitShasOutputSchema = z.object({
  commitShas: z.array(z.string()),
});

export const listCommitShasContract = oc
  .input(listBuildFilterOptionsInputSchema)
  .output(listCommitShasOutputSchema);

export const listBuildStatusesInputSchema = z.object({
  projectId: z.uuidv7().optional(),
});

export const listBuildStatusesOutputSchema = z.object({
  statuses: z.array(buildStatusSchema),
});

export const listStatusesContract = oc
  .input(listBuildStatusesInputSchema)
  .output(listBuildStatusesOutputSchema);

export const cancelBuildInputSchema = z.object({
  buildId: z.uuidv7(),
});

export const cancelBuildOutputSchema = z.object({
  ok: z.literal(true),
});

export const cancelBuildContract = oc.input(cancelBuildInputSchema).output(cancelBuildOutputSchema);

export const rebuildBuildInputSchema = z.object({
  buildId: z.uuidv7(),
});

export const rebuildBuildOutputSchema = z.object({
  buildId: z.uuidv7(),
});

export const rebuildBuildContract = oc
  .input(rebuildBuildInputSchema)
  .output(rebuildBuildOutputSchema);

export const buildThroughputStatusSchema = buildStatusSchema.exclude(["approved", "rejected"]);

export type BuildThroughputStatus = z.infer<typeof buildThroughputStatusSchema>;

export const getThroughputOutputSchema = z.object({
  buckets: z.array(
    z.object({
      startsAt: z.iso.datetime(),
      endsAt: z.iso.datetime(),
      counts: z.array(
        z.object({ status: buildThroughputStatusSchema, count: z.number().int().positive() }),
      ),
    }),
  ),
});

export type GetThroughputOutputSchema = z.infer<typeof getThroughputOutputSchema>;

export const getThroughputContract = oc.output(getThroughputOutputSchema);

export const contract = {
  createBuild: createBuildContract,
  confirmUpload: confirmUploadContract,
  confirmPlaywrightUpload: confirmPlaywrightUploadContract,
  findAncestorBuild: findAncestorBuildContract,
  getBuildStatus: getBuildStatusContract,
  cancel: cancelBuildContract,
  rebuild: rebuildBuildContract,
  list: listBuildsContract,
  getOne: getBuildContract,
  watchStatus: watchBuildStatusContract,
  listBranches: listBranchesContract,
  listAuthors: listAuthorsContract,
  listCommitShas: listCommitShasContract,
  listStatuses: listStatusesContract,
  getThroughput: getThroughputContract,
} as const;
