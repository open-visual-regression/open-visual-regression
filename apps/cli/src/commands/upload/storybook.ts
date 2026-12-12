import { Command } from "commander";
import { v7 as uuidv7 } from "uuid";

import {
  MAX_AFFECTED_REASON_LENGTH,
  MAX_AFFECTED_TRIGGER_LENGTH,
  type ConfirmUploadInputSchema,
} from "@ovr/api/contracts/builds";
import { readStoryTargets } from "@ovr/storybook-compat/manifest";
import { STATS_FILENAME } from "@ovr/storybook-compat/moduleGraph";

import { createClient } from "../../client";
import {
  getApiKey,
  getServerUrl,
  loadOvrConfig,
  resolveProject,
  resolveBlockExternalRequests,
  resolveScreenshotStability,
  resolveDiffThreshold,
  resolveViewports,
  resolveWaitForTimeout,
} from "../../config";
import { formatCliError, runStep } from "../../errors";
import { findUnaffectedTargets, type AffectedSelection } from "./affected";
import { createArtifactTarball, uploadArtifact } from "./artifact";
import { findBaseBuild } from "./baseBuild";
import {
  BuildFailedError,
  BuildNeedsReviewError,
  BuildTimeoutError,
  pollBuildStatus,
} from "./poll";

type StorybookCommandOptions = {
  dir: string;
  serverUrl?: string;
  branch: string;
  commit: string;
  pullRequest?: string;
  name: string;
  author?: string;
  wait?: boolean;
  onlyAffected?: boolean;
  timeout: string;
  config?: string;
  project?: string;
};

const truncate = (text: string, max: number): string =>
  text.length > max ? `${text.slice(0, max - 1)}…` : text;

// What the build page shows about how --only-affected chose the stories.
export const toAffectedFields = (
  selection: AffectedSelection | undefined,
): Pick<ConfirmUploadInputSchema, "affectedMode" | "affectedReason" | "affectedTrigger"> => {
  if (!selection) {
    return { affectedMode: "disabled" };
  }
  return {
    affectedMode: selection.mode,
    ...(selection.reason && {
      affectedReason: truncate(selection.reason, MAX_AFFECTED_REASON_LENGTH),
    }),
    ...(selection.trigger && {
      affectedTrigger: truncate(selection.trigger, MAX_AFFECTED_TRIGGER_LENGTH),
    }),
  };
};

// CI providers leave their pull request variable empty outside pull requests.
const parsePullRequestNumber = (pullRequest: string | undefined): number | undefined => {
  if (pullRequest === undefined || pullRequest === "") {
    return undefined;
  }

  const parsed = Number(pullRequest);

  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error("--pull-request must be a positive integer.");
  }

  return parsed;
};

export const createStorybookCommand = (): Command =>
  new Command("storybook")
    .description("Upload a Storybook static build to snapshot")
    .requiredOption("-d, --dir <path>", "path to storybook-static output directory")
    .option("--server-url <url>", "OVR server URL (defaults to ovr.config's serverUrl)")
    .requiredOption("--branch <name>", "branch name")
    .requiredOption("--commit <sha>", "commit SHA")
    .option("--pull-request <number>", "pull request number")
    .requiredOption("--name <name>", "build name (e.g. commit message)")
    .option("--author <author>", "commit author")
    .option("--wait", "wait for the build to finish processing before exiting")
    .option(
      "--only-affected",
      "only capture stories affected by changes since the last main-branch build (needs storybook build --stats-json)",
    )
    .option("--timeout <seconds>", "maximum seconds to wait for build result (with --wait)", "600")
    .option("-c, --config <path>", "path to ovr.config file")
    .option(
      "--project <id>",
      "ID of the project to upload to (defaults to ovr.config's project). Needed with an organization API key",
    )
    .action(async (options: StorybookCommandOptions) => {
      const apiKey = getApiKey();
      const serverUrl = await getServerUrl(process.cwd(), options.serverUrl, options.config);

      try {
        const targets = await readStoryTargets(options.dir);
        const config = await loadOvrConfig(process.cwd(), options.config);
        const viewports = resolveViewports(config);
        const diffThreshold = resolveDiffThreshold(config);
        const waitForTimeout = resolveWaitForTimeout(config);
        const blockExternalRequests = resolveBlockExternalRequests(config);
        const screenshotStability = resolveScreenshotStability(config);
        const { branch, commit: commitSha, name, author } = options;
        const pullRequestNumber = parsePullRequestNumber(options.pullRequest);

        const client = createClient(serverUrl, apiKey);

        const projectId = resolveProject(config, options.project);
        const base = await findBaseBuild({ client, cwd: process.cwd(), projectId });
        if (base.status === "missing") {
          console.log(
            `Comparing against the latest baselines instead of the merge base: ${base.reason}.`,
          );
        }

        const selection = options.onlyAffected
          ? await findUnaffectedTargets({
              base,
              storybookDir: options.dir,
              cwd: process.cwd(),
              targets,
              config: config?.onlyAffected,
            })
          : undefined;
        const unaffectedTargetIds = selection?.unaffectedTargetIds ?? [];

        console.log(`Creating build for ${branch}@${commitSha} (${targets.length} stories)...`);
        const { buildId, uploadUrl, buildUrl } = await runStep("creating the build", () =>
          client.builds.createBuild({
            ...(projectId && { projectId }),
            buildId: uuidv7(),
            branch,
            commitSha,
            pullRequestNumber,
            ...(base.status === "found" && { baseBuildId: base.build.id }),
            name,
            author,
            buildType: "storybook",
          }),
        );

        console.log("Uploading build artifact...");
        const artifact = await createArtifactTarball(options.dir, [STATS_FILENAME]);
        await runStep("uploading the build artifact", () => uploadArtifact(uploadUrl, artifact));

        await runStep("confirming the upload", () =>
          client.builds.confirmUpload({
            buildId,
            targets,
            viewports,
            diffThreshold,
            ...(waitForTimeout > 0 && { waitForTimeout }),
            blockExternalRequests,
            screenshotStability,
            ...(unaffectedTargetIds.length > 0 && { unaffectedTargetIds }),
            ...toAffectedFields(selection),
          }),
        );

        console.log(`Build published: ${buildUrl}`);

        if (!options.wait) {
          process.exit(0);
        }

        console.log("Waiting for result...");
        await pollBuildStatus({
          client,
          buildId,
          timeoutSeconds: Number(options.timeout),
          onPoll: (status) => console.log(`  status: ${status}`),
        });

        console.log("Build passed.");
        process.exit(0);
      } catch (error) {
        if (error instanceof BuildNeedsReviewError) {
          console.error(error.message);
        } else if (error instanceof BuildFailedError) {
          console.error(error.message);
        } else if (error instanceof BuildTimeoutError) {
          console.error(error.message);
        } else {
          console.error(formatCliError(error, serverUrl));
        }

        process.exit(1);
      }
    });
