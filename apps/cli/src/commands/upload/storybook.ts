import { Command } from "commander";
import { v7 as uuidv7 } from "uuid";

import { readStoryTargets } from "@ovr/storybook-compat/manifest";
import { STATS_FILENAME } from "@ovr/storybook-compat/moduleGraph";
import { DEFAULT_DEVICE_SCALE_FACTOR } from "@ovr/storybook-compat/parameters";

import { createClient } from "../../client";
import {
  getApiKey,
  getServerUrl,
  loadOvrConfig,
  resolveProject,
  resolveBlockExternalRequests,
  resolveDeviceScaleFactor,
  resolveReducedMotion,
  resolveScreenshotStability,
  resolveDiffHighlight,
  resolveDiffThreshold,
  resolveViewports,
  resolveWaitForTimeout,
} from "../../config";
import { formatCliError, runStep } from "../../errors";
import { findUnaffectedTargets } from "./affected";
import { uploadArtifact, withArtifactTarball } from "./artifact";
import { findBaseBranch } from "./baseBranch";
import { findBaseBuild } from "./baseBuild";
import {
  BuildFailedError,
  BuildNeedsReviewError,
  BuildTimeoutError,
  pollBuildStatus,
} from "./poll";
import { resolveTargetFiles } from "./targetFiles";

type StorybookCommandOptions = {
  dir: string;
  serverUrl?: string;
  branch: string;
  commit: string;
  pullRequest?: string;
  baseBranch?: string;
  name: string;
  author?: string;
  wait?: boolean;
  onlyAffected?: boolean;
  timeout: string;
  config?: string;
  project?: string;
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
    .option(
      "--base-branch <name>",
      "branch the pull request merges into. In a stack, the build is compared with that branch's build instead of the main branch",
    )
    .requiredOption("--name <name>", "build name (e.g. commit message)")
    .option("--author <author>", "commit author")
    .option("--wait", "wait for the build to finish processing before exiting")
    .option(
      "--only-affected",
      "only take snapshots that changes since the last main-branch build can affect (needs storybook build --stats-json)",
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
        const diffHighlight = resolveDiffHighlight(config);
        const waitForTimeout = resolveWaitForTimeout(config);
        const blockExternalRequests = resolveBlockExternalRequests(config);
        const screenshotStability = resolveScreenshotStability(config);
        const reducedMotion = resolveReducedMotion(config);
        const deviceScaleFactor = resolveDeviceScaleFactor(config);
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

        const baseBranch = await findBaseBranch({
          cwd: process.cwd(),
          branch,
          baseBranch: options.baseBranch,
          mainBranch: base.mainBranch,
          config: config?.onlyAffected,
        });

        const unaffectedTargetIds = options.onlyAffected
          ? await findUnaffectedTargets({
              base,
              branch,
              storybookDir: options.dir,
              cwd: process.cwd(),
              targets,
              config: config?.onlyAffected,
            })
          : [];

        const uploadTargets = await resolveTargetFiles({ targets, cwd: process.cwd() });

        console.log(`Creating build for ${branch}@${commitSha} (${targets.length} stories)...`);
        const { buildId, uploadUrl, buildUrl } = await runStep("creating the build", () =>
          client.builds.createBuild({
            ...(projectId && { projectId }),
            buildId: uuidv7(),
            branch,
            commitSha,
            pullRequestNumber,
            ...(base.status === "found" && { baseBuildId: base.build.id }),
            ...(baseBranch && {
              baseBranch: baseBranch.name,
              baseCommitShas: baseBranch.commitShas,
            }),
            name,
            author,
            buildType: "storybook",
          }),
        );

        console.log("Uploading build artifact...");
        await withArtifactTarball(options.dir, [STATS_FILENAME], (tarballPath) =>
          runStep("uploading the build artifact", () => uploadArtifact(uploadUrl, tarballPath)),
        );

        await runStep("confirming the upload", () =>
          client.builds.confirmUpload({
            buildId,
            targets: uploadTargets,
            viewports,
            diffThreshold,
            ...(diffHighlight && { diffHighlight }),
            ...(waitForTimeout > 0 && { waitForTimeout }),
            blockExternalRequests,
            screenshotStability,
            ...(reducedMotion && { reducedMotion }),
            ...(deviceScaleFactor !== DEFAULT_DEVICE_SCALE_FACTOR && { deviceScaleFactor }),
            ...(unaffectedTargetIds.length > 0 && { unaffectedTargetIds }),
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
