import { Command } from "commander";

import { createClient } from "../../client";
import { getServerUrl } from "../../config";
import { resolveUploadCredential } from "../../credentials";
import { formatCliError } from "../../errors";

type BuildsFinalizeCommandOptions = {
  commit: string;
  serverUrl?: string;
  config?: string;
  json?: boolean;
};

export const formatFinalizeOutput = (
  commitSha: string,
  buildCount: number,
  json: boolean | undefined,
): string => {
  if (json) {
    return JSON.stringify({ commitSha, buildCount }, null, 2);
  }

  const shortSha = commitSha.slice(0, 7);

  if (buildCount === 0) {
    return `Finalized ${shortSha}, but none of its builds are from a project connected to a repository, so there's no status check to update.`;
  }

  return `Finalized ${shortSha}. Its status check covers ${buildCount} ${buildCount === 1 ? "build" : "builds"} and can pass once they do.`;
};

export const finalizeCommand = new Command("finalize")
  .description(
    "Say CI has uploaded every build for a commit, so its combined status check can pass",
  )
  .requiredOption("--commit <sha>", "commit SHA, the same one the builds were uploaded with")
  .option("--server-url <url>", "OVR server URL (defaults to ovr.config's serverUrl)")
  .option("-c, --config <path>", "path to ovr.config file")
  .option("--json", "print the commit and how many builds its status covers as JSON")
  .action(async (options: BuildsFinalizeCommandOptions) => {
    const serverUrl = await getServerUrl(process.cwd(), options.serverUrl, options.config);

    try {
      const credential = resolveUploadCredential(serverUrl);
      const client = createClient(serverUrl, credential);

      const { buildCount } = await client.builds.finalizeCommit({ commitSha: options.commit });

      console.log(formatFinalizeOutput(options.commit, buildCount, options.json));
    } catch (error) {
      console.error(formatCliError(error, serverUrl));
      process.exit(1);
    }
  });
