"use server";

import { ORPCError } from "@orpc/client";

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
import { finalizeCommit as finalizeCommitService } from "@ovr/builds/commits";
import { dbClient } from "@ovr/db/client";
import { buildWebLinks } from "@ovr/git-status/webLinks";
import { checkBuildReviewable } from "@ovr/reviews/reviewable";
import { storage } from "@ovr/storage";

import { buildStatusHub } from "@/lib/events/buildStatusHub";

import {
  callerMiddleware,
  authenticatedMiddleware,
  organizationBuildMiddleware,
  reviewerMiddleware,
  type Uploader,
  uploaderMiddleware,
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

const UPLOAD_URL_TTL_SECONDS = 3600;

// The project an upload goes to. An API key always uploads to its own project, and an upload
// token uploads to whichever project in its organization the request names.
const resolveUploadProjectId = async (
  uploader: Uploader,
  requestedProjectId: string | undefined,
): Promise<string> => {
  if (uploader.kind === "apiKey") {
    if (requestedProjectId && requestedProjectId !== uploader.projectId) {
      throw new ORPCError("FORBIDDEN", { message: "this API key belongs to another project" });
    }

    return uploader.projectId;
  }

  if (!requestedProjectId) {
    throw new ORPCError("BAD_REQUEST", {
      message: "an upload token needs a project: set `project` in ovr.config or pass --project",
    });
  }

  const project = await dbClient.projects.getProject({
    projectId: requestedProjectId,
    organizationId: uploader.organizationId,
  });

  if (!project) {
    throw new ORPCError("NOT_FOUND", { message: "no project with this ID" });
  }

  return project.id;
};

// Main-branch builds are approved automatically and become the baselines everything else is
// compared against, so an upload token can only upload one when its credential vouched that the
// job runs the main branch's own code. Otherwise a pull request's job could replace the
// baselines with its own changes and skip review.
const assertCanUploadToBranch = async (
  uploader: Extract<Uploader, { kind: "uploadToken" }>,
  projectId: string,
  branch: string,
) => {
  const project = await dbClient.projects.findById(projectId);

  if (!project || branch !== project.gitMainBranch) {
    return;
  }

  if (uploader.ref !== `refs/heads/${project.gitMainBranch}`) {
    throw new ORPCError("FORBIDDEN", {
      message: `only a job running on ${project.gitMainBranch} itself can upload ${project.gitMainBranch}-branch builds, which become the baselines`,
    });
  }
};

// Whether the uploader can see this build: an API key only sees its own project's builds, and an
// upload token sees any build in its organization.
const canAccessBuild = async (uploader: Uploader, projectId: string): Promise<boolean> => {
  if (uploader.kind === "apiKey") {
    return projectId === uploader.projectId;
  }

  const project = await dbClient.projects.getProject({
    projectId,
    organizationId: uploader.organizationId,
  });

  return !!project;
};

// The user behind an upload, if any. A project key outlives the user who created it, so once
// they're deleted, its builds have no creator rather than failing on a user that no longer exists.
const findUploaderUserId = async (uploader: Uploader): Promise<string | null> => {
  if (uploader.kind !== "apiKey") {
    return null;
  }

  const keyOwner = await dbClient.users.findById(uploader.keyOwnerId);
  return keyOwner?.id ?? null;
};

export const createBuild = os.builds.createBuild
  .use(uploaderMiddleware)
  .handler(async ({ input, context }) => {
    const { uploader } = context;
    const projectId = await resolveUploadProjectId(uploader, input.projectId);

    if (uploader.kind === "uploadToken") {
      await assertCanUploadToBranch(uploader, projectId, input.branch);
    }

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
      },
      await findUploaderUserId(uploader),
      uploader.kind === "uploadToken" ? uploader.fingerprint : null,
    );

    if (result.status === "error") {
      if (result.error === "BUILD_ID_CONFLICT") {
        throw new ORPCError("CONFLICT", { message: "this build id is already in use" });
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

export const confirmUpload = os.builds.confirmUpload
  .use(uploaderMiddleware)
  .handler(async ({ input, context }) => {
    const build = await dbClient.builds.findById(input.buildId);

    if (!build || !(await canAccessBuild(context.uploader, build.projectId))) {
      throw new ORPCError("NOT_FOUND");
    }

    const result = await confirmBuildUpload(input.buildId, {
      targets: input.targets,
      viewports: input.viewports,
      diffThreshold: input.diffThreshold ?? DEFAULT_DIFF_THRESHOLD,
      waitForTimeout: input.waitForTimeout,
      blockExternalRequests: input.blockExternalRequests,
      screenshotStability: input.screenshotStability,
      unaffectedTargetIds: input.unaffectedTargetIds,
    });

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

      throw new ORPCError(
        result.error === "ARTIFACT_MISSING" ? "PRECONDITION_FAILED" : "NOT_FOUND",
      );
    }

    return { ok: true as const };
  })
  .actionable();

// The organization whose commit is finalized. An upload token finalizes commits in its own
// organization, and an API key only a commit its project has a build on, so a key for one project
// can't finalize commits it has nothing to do with.
const resolveFinalizeOrganizationId = async (
  uploader: Uploader,
  commitSha: string,
): Promise<string> => {
  if (uploader.kind === "uploadToken") {
    return uploader.organizationId;
  }

  const project = await dbClient.projects.findById(uploader.projectId);
  const [build] = await dbClient.builds.findMany(
    { projectIds: [uploader.projectId], commitShas: [commitSha] },
    { limit: 1 },
  );

  if (!project || !build) {
    throw new ORPCError("NOT_FOUND", {
      message: "this API key's project has no build for this commit",
    });
  }

  return project.organizationId;
};

export const finalizeCommit = os.builds.finalizeCommit
  .use(uploaderMiddleware)
  .handler(async ({ input, context }) => {
    const organizationId = await resolveFinalizeOrganizationId(context.uploader, input.commitSha);

    const result = await finalizeCommitService({ organizationId, commitSha: input.commitSha });

    if (result.status === "error") {
      throw new ORPCError("SERVICE_UNAVAILABLE", {
        message: "the build queue is unavailable, so the commit status wasn't published",
      });
    }

    return result.data;
  })
  .actionable();

export const findAncestorBuild = os.builds.findAncestorBuild
  .use(uploaderMiddleware)
  .handler(async ({ input, context }) => {
    const projectId = await resolveUploadProjectId(context.uploader, input.projectId);
    const result = await findAncestorBuildService(projectId, input.commitShas);

    if (result.status === "error") {
      throw new ORPCError("NOT_FOUND");
    }

    return { build: result.data };
  })
  .actionable();

export const getBuildStatus = os.builds.getBuildStatus
  .use(uploaderMiddleware)
  .handler(async ({ input, context }) => {
    const build = await dbClient.builds.findById(input.buildId);

    if (!build) {
      throw new ORPCError("NOT_FOUND");
    }

    if (!(await canAccessBuild(context.uploader, build.projectId))) {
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
  ARTIFACT_MISSING: "this build's storybook has been cleaned up",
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
    const [canceler, rebuildable, reviewable, gitIntegration, baseBuild] = await Promise.all([
      build.canceledBy ? dbClient.users.findById(build.canceledBy) : null,
      checkRebuildable(build, { isLatestBuild }),
      checkBuildReviewable(build, { isLatestBuild }),
      dbClient.gitIntegrations.findByProject(project.id),
      build.baseBuildId ? dbClient.builds.findById(build.baseBuildId) : null,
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
