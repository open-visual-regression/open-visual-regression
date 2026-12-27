"use server";

import { ORPCError } from "@orpc/client";

import type { BuildType, CreateBuildInputSchema } from "@ovr/api/contracts/builds";
import {
  cancelBuild as cancelBuildService,
  checkRebuildable,
  confirmBuildUpload,
  createBuild as createBuildService,
  DEFAULT_DIFF_THRESHOLD,
  findAncestorBuild as findAncestorBuildService,
  getArtifactPath,
  findLatestBuildId,
  rebuildBuild as rebuildBuildService,
  type RebuildBlockedReason,
} from "@ovr/builds/builds";
import { dbClient } from "@ovr/db/client";
import { buildWebLinks } from "@ovr/git-status/webLinks";
import { checkBuildReviewable } from "@ovr/reviews/reviewable";
import { storage } from "@ovr/storage";

import { buildStatusHub } from "@/lib/events/buildStatusHub";

import {
  callerMiddleware,
  apiKeyMiddleware,
  type ApiKeyScope,
  authenticatedMiddleware,
  organizationBuildMiddleware,
  reviewerMiddleware,
} from "./middleware";
import { os } from "./os";
import {
  getBuildDisplayStatus,
  getBuildStatusFilters,
  getBuildStatusOutput,
  getBuildUrl,
  isTerminalBuildStatus,
} from "./utils/buildStatus";
import { getBuildTimings } from "./utils/buildTimings";
import { fillThroughputBuckets, getThroughputBuckets } from "./utils/throughput";

const UPLOAD_URL_TTL_SECONDS = 3600;

const resolveKeyProjectId = async (
  keyScope: ApiKeyScope,
  requestedProjectId: string | undefined,
): Promise<string> => {
  if (keyScope.kind === "project") {
    if (requestedProjectId && requestedProjectId !== keyScope.projectId) {
      throw new ORPCError("FORBIDDEN", { message: "this API key belongs to another project" });
    }

    return keyScope.projectId;
  }

  if (!requestedProjectId) {
    throw new ORPCError("BAD_REQUEST", {
      message:
        "an organization API key needs a project: set `project` in ovr.config or pass --project",
    });
  }

  const project = await dbClient.projects.getProject({
    projectId: requestedProjectId,
    organizationId: keyScope.organizationId,
  });

  if (!project) {
    throw new ORPCError("NOT_FOUND", { message: "no project with this ID" });
  }

  return project.id;
};

const canKeyAccessProject = async (keyScope: ApiKeyScope, projectId: string): Promise<boolean> =>
  keyScope.kind === "project"
    ? projectId === keyScope.projectId
    : Boolean(
        await dbClient.projects.getProject({ projectId, organizationId: keyScope.organizationId }),
      );

type UploadableBuildType = NonNullable<CreateBuildInputSchema["buildType"]>;

const BUILD_TYPE_CONFLICT_MESSAGES: Record<UploadableBuildType, string> = {
  playwright: "this project has Storybook builds, so upload Playwright replays to another project",
  storybook: "this project has Playwright replays, so upload Storybook builds to another project",
};

export const createBuild = os.builds.createBuild
  .use(apiKeyMiddleware)
  .handler(async ({ input, context }) => {
    const projectId = await resolveKeyProjectId(context.keyScope, input.projectId);

    // An API key outlives the user who created it. Once they're deleted, its builds have no
    // creator rather than failing on a user that no longer exists.
    const keyOwner = await dbClient.users.findById(context.apiKey.referenceId);

    const result = await createBuildService(
      {
        buildId: input.buildId,
        projectId,
        branch: input.branch,
        commitSha: input.commitSha,
        pullRequestNumber: input.pullRequestNumber,
        baseBuildId: input.baseBuildId,
        name: input.name,
        author: input.author,
        buildType: input.buildType,
      },
      keyOwner?.id ?? null,
    );

    if (result.status === "error") {
      if (result.error === "BUILD_ID_CONFLICT") {
        throw new ORPCError("CONFLICT", { message: "this build id is already in use" });
      }

      if (result.error === "BUILD_TYPE_CONFLICT") {
        throw new ORPCError("CONFLICT", {
          message: BUILD_TYPE_CONFLICT_MESSAGES[input.buildType ?? "storybook"],
        });
      }

      throw new ORPCError("NOT_FOUND");
    }

    const uploadUrl = await storage.getPresignedUploadUrl(
      getArtifactPath(projectId, result.data),
      UPLOAD_URL_TTL_SECONDS,
    );

    return {
      buildId: result.data,
      uploadUrl,
      buildUrl: getBuildUrl(projectId, result.data),
    };
  })
  .actionable();

type ConfirmUploadInput = Parameters<typeof confirmBuildUpload>[1];

const confirmUploadForKey = async (
  keyScope: ApiKeyScope,
  buildId: string,
  buildType: BuildType,
  input: ConfirmUploadInput,
) => {
  const build = await dbClient.builds.findById(buildId);

  if (
    !build ||
    build.buildType !== buildType ||
    !(await canKeyAccessProject(keyScope, build.projectId))
  ) {
    throw new ORPCError("NOT_FOUND");
  }

  const result = await confirmBuildUpload(buildId, input);

  if (result.status === "error") {
    if (result.error === "BUILD_CANCELED") {
      throw new ORPCError("CONFLICT", {
        message: "this build was superseded by a newer build on the branch",
      });
    }

    if (result.error === "BUILD_FAILED") {
      throw new ORPCError("CONFLICT", {
        message: `this build has already failed: ${build.errorMessage ?? "unknown error"}`,
      });
    }

    if (result.error === "QUEUE_UNAVAILABLE") {
      throw new ORPCError("SERVICE_UNAVAILABLE", {
        message: "the build queue is unavailable, so the build was marked as failed",
      });
    }

    throw new ORPCError(result.error === "ARTIFACT_MISSING" ? "PRECONDITION_FAILED" : "NOT_FOUND");
  }

  return { ok: true as const };
};

export const confirmUpload = os.builds.confirmUpload
  .use(apiKeyMiddleware)
  .handler(({ input, context }) =>
    confirmUploadForKey(context.keyScope, input.buildId, "storybook", {
      targets: input.targets,
      viewports: input.viewports,
      diffThreshold: input.diffThreshold ?? DEFAULT_DIFF_THRESHOLD,
      diffHighlight: input.diffHighlight,
      waitForTimeout: input.waitForTimeout,
      blockExternalRequests: input.blockExternalRequests,
      screenshotStability: input.screenshotStability,
      reducedMotion: input.reducedMotion,
      deviceScaleFactor: input.deviceScaleFactor,
      unaffectedTargetIds: input.unaffectedTargetIds,
    }),
  )
  .actionable();

export const confirmPlaywrightUpload = os.builds.confirmPlaywrightUpload
  .use(apiKeyMiddleware)
  .handler(({ input, context }) =>
    confirmUploadForKey(context.keyScope, input.buildId, "playwright", {
      targets: input.replays,
      viewports: [],
      diffThreshold: DEFAULT_DIFF_THRESHOLD,
    }),
  )
  .actionable();

export const findAncestorBuild = os.builds.findAncestorBuild
  .use(apiKeyMiddleware)
  .handler(async ({ input, context }) => {
    const projectId = await resolveKeyProjectId(context.keyScope, input.projectId);
    const result = await findAncestorBuildService(projectId, input.commitShas);

    if (result.status === "error") {
      throw new ORPCError("NOT_FOUND");
    }

    return result.data;
  })
  .actionable();

export const getBuildStatus = os.builds.getBuildStatus
  .use(apiKeyMiddleware)
  .handler(async ({ input, context }) => {
    const build = await dbClient.builds.findById(input.buildId);

    if (!build) {
      throw new ORPCError("NOT_FOUND");
    }

    if (!(await canKeyAccessProject(context.keyScope, build.projectId))) {
      throw new ORPCError("FORBIDDEN");
    }

    return getBuildStatusOutput(build);
  })
  .actionable();

export const watchStatus = os.builds.watchStatus
  .use(authenticatedMiddleware)
  .use(organizationBuildMiddleware)
  .handler(async function* ({ context, signal }) {
    const { build } = context;
    const events = buildStatusHub.subscribe(build.id, signal);

    const current = (await dbClient.builds.findById(build.id)) ?? build;
    let output = getBuildStatusOutput(current);
    yield output;

    if (isTerminalBuildStatus(output.status)) {
      return;
    }

    for await (const event of events) {
      output = getBuildStatusOutput({ ...event, id: build.id, projectId: build.projectId });
      yield output;

      if (isTerminalBuildStatus(output.status)) {
        return;
      }
    }
  })
  .actionable();

export const cancel = os.builds.cancel
  .use(callerMiddleware("builds", "write"))
  .use(reviewerMiddleware)
  .use(organizationBuildMiddleware)
  .handler(async ({ context }) => {
    const result = await cancelBuildService(context.build.id, context.user.id);

    if (result.status === "error") {
      throw new ORPCError(result.error === "BUILD_NOT_FOUND" ? "NOT_FOUND" : "CONFLICT");
    }

    return { ok: true as const };
  })
  .actionable();

const REBUILD_ERROR_MESSAGES: Record<RebuildBlockedReason | "ARTIFACT_MISSING", string> = {
  NOT_SETTLED: "this build is still running",
  NOT_LATEST_ON_BRANCH: "a newer build has landed on this branch",
  NO_EXTRACT_DEFAULTS: "this build was captured before rebuilding was supported",
  ARTIFACT_MISSING: "this build's upload has been cleaned up",
};

export const rebuild = os.builds.rebuild
  .use(callerMiddleware("builds", "write"))
  .use(reviewerMiddleware)
  .use(organizationBuildMiddleware)
  .handler(async ({ context }) => {
    const result = await rebuildBuildService(context.build.id, context.user.id);

    if (result.status === "error") {
      if (result.error === "BUILD_NOT_FOUND") {
        throw new ORPCError("NOT_FOUND");
      }

      throw new ORPCError(
        result.error === "ARTIFACT_MISSING" ? "PRECONDITION_FAILED" : "CONFLICT",
        { message: REBUILD_ERROR_MESSAGES[result.error] },
      );
    }

    return { buildId: result.data };
  })
  .actionable();

export const list = os.builds.list
  .use(callerMiddleware("builds", "read"))
  .handler(async ({ input, context }) => {
    const {
      projectIds,
      processingStatus,
      reviewStatus,
      statuses,
      branches,
      commitShas,
      authors,
      search,
      sortDirection = "desc",
      limit = 20,
      cursor,
    } = input ?? {};

    const {
      builds: rows,
      total,
      nextCursor,
    } = await dbClient.builds.findAll({
      organizationId: context.organizationId,
      projectIds,
      processingStatus,
      reviewStatus,
      statuses: statuses ? getBuildStatusFilters(statuses) : undefined,
      branches,
      commitShas,
      authors,
      search,
      sortDirection,
      limit,
      cursor,
    });

    return {
      builds: rows.map((build) => ({
        id: build.id,
        project: { id: build.projectId, name: build.projectName },
        branch: build.branch,
        errorMessage: build.errorMessage,
        commitSha: build.commitSha,
        name: build.name,
        author: build.author,
        status: getBuildDisplayStatus(build),
        buildType: build.buildType,
        createdAt: build.createdAt,
        ...getBuildTimings(build),
        runNumber: build.runNumber,
      })),
      total,
      nextCursor,
    };
  })
  .actionable();

const getFilterOptionsScope = async (projectId: string | undefined, organizationId: string) => {
  if (!projectId) {
    return { organizationId };
  }

  const project = await dbClient.projects.getProject({ projectId, organizationId });

  if (!project) {
    throw new ORPCError("NOT_FOUND");
  }

  return { organizationId, projectId };
};

export const listBranches = os.builds.listBranches
  .use(authenticatedMiddleware)
  .handler(async ({ input, context }) => {
    const scope = await getFilterOptionsScope(input.projectId, context.organizationId);

    const branches = await dbClient.builds.findBranches(scope, {
      search: input.search,
      limit: input.limit,
    });

    return { branches };
  })
  .actionable();

export const listAuthors = os.builds.listAuthors
  .use(authenticatedMiddleware)
  .handler(async ({ input, context }) => {
    const scope = await getFilterOptionsScope(input.projectId, context.organizationId);

    const authors = await dbClient.builds.findAuthors(scope, {
      search: input.search,
      limit: input.limit,
    });

    return { authors };
  })
  .actionable();

export const listCommitShas = os.builds.listCommitShas
  .use(authenticatedMiddleware)
  .handler(async ({ input, context }) => {
    const scope = await getFilterOptionsScope(input.projectId, context.organizationId);

    const commitShas = await dbClient.builds.findCommitShas(scope, {
      search: input.search,
      limit: input.limit,
    });

    return { commitShas };
  })
  .actionable();

export const listStatuses = os.builds.listStatuses
  .use(authenticatedMiddleware)
  .handler(async ({ input, context }) => {
    const scope = await getFilterOptionsScope(input.projectId, context.organizationId);

    return { statuses: await dbClient.builds.findStatuses(scope) };
  })
  .actionable();

export const getOne = os.builds.getOne
  .use(callerMiddleware("builds", "read"))
  .use(organizationBuildMiddleware)
  .handler(async ({ context }) => {
    const { build, project } = context;

    const latestBuildId = await findLatestBuildId(build);
    const isLatestBuild = latestBuildId === null;
    const [canceler, rebuildable, reviewable, gitIntegration, baseBuild, runNumber] =
      await Promise.all([
        build.canceledBy ? dbClient.users.findById(build.canceledBy) : null,
        checkRebuildable(build, { isLatestBuild }),
        checkBuildReviewable(build, { isLatestBuild }),
        dbClient.gitIntegrations.findByProject(project.id),
        build.baseBuildId ? dbClient.builds.findById(build.baseBuildId) : null,
        dbClient.builds.findRunNumber(build.id),
      ]);
    const links = gitIntegration
      ? buildWebLinks(gitIntegration.provider, gitIntegration.repoIdentifier)
      : null;

    return {
      build: {
        id: build.id,
        project: { id: project.id, name: project.name },
        branch: build.branch,
        commitSha: build.commitSha,
        errorMessage: build.errorMessage,
        name: build.name,
        author: build.author,
        status: getBuildDisplayStatus(build),
        canceledBy: canceler?.name ?? null,
        isRebuildable: rebuildable.status === "ok",
        isReviewable: reviewable.status === "ok",
        latestBuildId,
        buildType: build.buildType,
        createdAt: build.createdAt,
        ...getBuildTimings(build),
        runNumber: runNumber ?? 1,
        commitUrl: links?.commitUrl(build.commitSha) ?? null,
        branchUrl: links?.branchUrl(build.branch) ?? null,
        pullRequestNumber: build.pullRequestNumber,
        pullRequestUrl: build.pullRequestNumber
          ? (links?.pullRequestUrl(build.pullRequestNumber) ?? null)
          : null,
        mainBranch: project.gitMainBranch,
        mainBranchUrl: links?.branchUrl(project.gitMainBranch) ?? null,
        baseBuild: baseBuild ? { id: baseBuild.id, commitSha: baseBuild.commitSha } : null,
      },
    };
  })
  .actionable();

export const getThroughput = os.builds.getThroughput
  .use(authenticatedMiddleware)
  .handler(async ({ context }) => {
    const buckets = getThroughputBuckets();
    const rows = await dbClient.builds.countCreatedByStatus({
      organizationId: context.organizationId,
      buckets,
    });

    return { buckets: fillThroughputBuckets(buckets, rows) };
  })
  .actionable();
