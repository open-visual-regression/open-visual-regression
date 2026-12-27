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
import { findUnaffectedTargets } from "./affected";
import { findBaseBuild } from "./baseBuild";
import { formatUploadError, parsePullRequestNumber, publishBuild } from "./publish";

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

        console.log(`Creating build for ${branch}@${commitSha} (${targets.length} stories)...`);
        await publishBuild({
          client,
          build: {
            ...(projectId && { projectId }),
            buildId: uuidv7(),
            branch,
            commitSha,
            pullRequestNumber,
            ...(base.status === "found" && { baseBuildId: base.build.id }),
            name,
            author,
            buildType: "storybook",
          },
          dir: options.dir,
          exclude: [STATS_FILENAME],
          confirm: (buildId) =>
            client.builds.confirmUpload({
              buildId,
              targets,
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
          wait: options.wait,
          timeout: options.timeout,
        });
        process.exit(0);
      } catch (error) {
        console.error(formatUploadError(error, serverUrl));
        process.exit(1);
      }
    });
