import { Command } from "commander";

import { createClient } from "../../client";
import { getServerUrl } from "../../config";
import { resolveUploadCredential } from "../../credentials";
import { formatCliError } from "../../errors";

type CommitsFinalizeCommandOptions = {
  commit: string;
  serverUrl?: string;
  config?: string;
  json?: boolean;
};

type FinalizeResult = {
  buildCount: number;
  repositoryCount: number;
};

export const formatFinalizeOutput = (
  commitSha: string,
  { buildCount, repositoryCount }: FinalizeResult,
  json: boolean | undefined,
): string => {
  if (json) {
    return JSON.stringify({ commitSha, buildCount, repositoryCount }, null, 2);
  }

  const shortSha = commitSha.slice(0, 7);
  const builds = `${buildCount} ${buildCount === 1 ? "build" : "builds"}`;

  if (buildCount === 0) {
    return `Finalized ${shortSha}. None of its builds report to a combined status check, so there's nothing to update.`;
  }

  if (repositoryCount === 0) {
    return `Finalized ${shortSha}. Its status check covers ${builds}, but there's no git integration to post it with.`;
  }

  return `Finalized ${shortSha}. Its status check covers ${builds} and can pass once ${buildCount === 1 ? "it does" : "they do"}.`;
};

export const finalizeCommand = new Command("finalize")
  .description(
    "Say CI has uploaded every build for a commit, so its combined status check can pass",
  )
  .requiredOption("--commit <sha>", "commit SHA, the same one the builds were uploaded with")
  .option("--server-url <url>", "OVR server URL (defaults to ovr.config's serverUrl)")
  .option("-c, --config <path>", "path to ovr.config file")
  .option(
    "--json",
    "print the commit, how many builds its status covers and how many repositories it's posted to as JSON",
  )
  .action(async (options: CommitsFinalizeCommandOptions) => {
    const serverUrl = await getServerUrl(process.cwd(), options.serverUrl, options.config);

    try {
      const credential = resolveUploadCredential(serverUrl);
      const client = createClient(serverUrl, credential);

      const result = await client.commits.finalize({ commitSha: options.commit });

      console.log(formatFinalizeOutput(options.commit, result, options.json));
    } catch (error) {
      console.error(formatCliError(error, serverUrl));
      process.exit(1);
    }
  });
