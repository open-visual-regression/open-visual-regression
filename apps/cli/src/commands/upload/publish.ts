import { ORPCError } from "@orpc/client";

import type { OvrClient } from "../../client";
import { formatCliError, runStep, UnsupportedByServerError } from "../../errors";
import { uploadArtifact, withArtifactTarball } from "./artifact";
import {
  BuildFailedError,
  BuildNeedsReviewError,
  BuildTimeoutError,
  pollBuildStatus,
} from "./poll";

type CreateBuildInput = Parameters<OvrClient["builds"]["createBuild"]>[0];

type PublishBuildInput = {
  client: OvrClient;
  build: CreateBuildInput;
  dir: string;
  exclude?: string[];
  confirm: (buildId: string) => Promise<unknown>;
  wait?: boolean;
  timeout: string;
};

type InputIssue = { path?: PropertyKey[] };

const isBuildTypeRejected = (error: unknown): boolean => {
  if (!(error instanceof ORPCError) || error.code !== "BAD_REQUEST") {
    return false;
  }

  const issues: InputIssue[] = error.data?.issues ?? [];
  return issues.some(({ path }) => path?.[0] === "buildType");
};

const createBuild = async (client: OvrClient, build: CreateBuildInput) => {
  try {
    return await client.builds.createBuild(build);
  } catch (error) {
    throw isBuildTypeRejected(error) ? new UnsupportedByServerError(null) : error;
  }
};

export const publishBuild = async ({
  client,
  build,
  dir,
  exclude = [],
  confirm,
  wait,
  timeout,
}: PublishBuildInput): Promise<void> => {
  const { buildId, uploadUrl, buildUrl } = await runStep("creating the build", () =>
    createBuild(client, build),
  );

  console.log("Uploading build artifact...");
  await withArtifactTarball(dir, exclude, (tarballPath) =>
    runStep("uploading the build artifact", () => uploadArtifact(uploadUrl, tarballPath)),
  );

  await runStep("confirming the upload", () => confirm(buildId));

  console.log(`Build published: ${buildUrl}`);

  if (!wait) {
    return;
  }

  console.log("Waiting for result...");
  await pollBuildStatus({
    client,
    buildId,
    timeoutSeconds: Number(timeout),
    onPoll: (status) => console.log(`  status: ${status}`),
  });

  console.log("Build passed.");
};

export const formatUploadError = (error: unknown, serverUrl: string): string =>
  error instanceof BuildNeedsReviewError ||
  error instanceof BuildFailedError ||
  error instanceof BuildTimeoutError
    ? error.message
    : formatCliError(error, serverUrl);

// CI providers leave their pull request variable empty outside pull requests.
export const parsePullRequestNumber = (pullRequest: string | undefined): number | undefined => {
  if (pullRequest === undefined || pullRequest === "") {
    return undefined;
  }

  const parsed = Number(pullRequest);

  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error("--pull-request must be a positive integer.");
  }

  return parsed;
};
