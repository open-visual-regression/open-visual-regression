import { Command } from "commander";
import { v7 as uuidv7 } from "uuid";

import { createClient } from "../../client";
import { getApiKey, getServerUrl, loadOvrConfig, resolveProject } from "../../config";
import { findBaseBuild } from "./baseBuild";
import { formatUploadError, parsePullRequestNumber, publishBuild } from "./publish";
import { readReplays, withReplayFiles } from "./replays";

type PlaywrightCommandOptions = {
  report: string;
  serverUrl?: string;
  branch: string;
  commit: string;
  pullRequest?: string;
  name: string;
  author?: string;
  wait?: boolean;
  timeout: string;
  config?: string;
  project?: string;
};

export const createPlaywrightCommand = (): Command =>
  new Command("playwright")
    .description("Upload the videos of a Playwright test run to review")
    .requiredOption("-r, --report <path>", "path to the report from Playwright's JSON reporter")
    .option("--server-url <url>", "OVR server URL (defaults to ovr.config's serverUrl)")
    .requiredOption("--branch <name>", "branch name")
    .requiredOption("--commit <sha>", "commit SHA")
    .option("--pull-request <number>", "pull request number")
    .requiredOption("--name <name>", "build name (e.g. commit message)")
    .option("--author <author>", "commit author")
    .option("--wait", "wait for the build to finish processing before exiting")
    .option("--timeout <seconds>", "maximum seconds to wait for build result (with --wait)", "600")
    .option("-c, --config <path>", "path to ovr.config file")
    .option(
      "--project <id>",
      "ID of the project to upload to (defaults to ovr.config's project). Needed with an organization API key",
    )
    .action(async (options: PlaywrightCommandOptions) => {
      const apiKey = getApiKey();
      const serverUrl = await getServerUrl(process.cwd(), options.serverUrl, options.config);

      try {
        const { replays, failedTests, testsWithoutVideo, errors } = await readReplays(
          options.report,
        );
        const config = await loadOvrConfig(process.cwd(), options.config);
        const { branch, commit: commitSha, name, author } = options;
        const pullRequestNumber = parsePullRequestNumber(options.pullRequest);
        const testsWithoutScreenshot = replays.filter(
          (replay) => replay.videoPath && !replay.screenshotPath,
        ).length;

        if (errors.length > 0) {
          console.log(
            `Warning: Playwright reported errors outside the tests:\n${errors.join("\n")}`,
          );
        }

        if (failedTests.length > 0) {
          console.log(
            `These tests failed, so the build will fail too:\n${failedTests.map((test) => `  ${test}`).join("\n")}`,
          );
        }

        if (testsWithoutVideo > 0) {
          console.log(`Tests left out because they have no video: ${testsWithoutVideo}.`);
        }

        if (testsWithoutScreenshot > 0) {
          console.log(
            `Warning: tests without a screenshot: ${testsWithoutScreenshot}. They have no preview, and their videos can stop before the result shows. Set \`screenshot\` to "on" under \`use\` in your Playwright config.`,
          );
        }

        const client = createClient(serverUrl, apiKey);

        const projectId = resolveProject(config, options.project);
        const base = await findBaseBuild({ client, cwd: process.cwd(), projectId });
        if (base.status === "missing") {
          console.log(
            `Comparing against the latest baselines instead of the merge base: ${base.reason}.`,
          );
        }

        console.log(`Creating build for ${branch}@${commitSha} (${replays.length} tests)...`);
        await withReplayFiles(replays, (dir, files) =>
          publishBuild({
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
              buildType: "playwright",
            },
            dir,
            confirm: (buildId) =>
              client.builds.confirmPlaywrightUpload({ buildId, replays: files }),
            wait: options.wait,
            timeout: options.timeout,
          }),
        );
        process.exit(0);
      } catch (error) {
        console.error(formatUploadError(error, serverUrl));
        process.exit(1);
      }
    });
