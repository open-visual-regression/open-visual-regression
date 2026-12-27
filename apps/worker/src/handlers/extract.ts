import { failBuild } from "@ovr/builds/builds";
import { extractBuild } from "@ovr/capture/extract";
import { extractReplays } from "@ovr/capture/replays";
import { dbClient } from "@ovr/db/client";
import type { ExtractJobPayload } from "@ovr/queue";

type ExtractJob = { data: ExtractJobPayload };

export const run = async (job: ExtractJob): Promise<void> => {
  const build = await dbClient.builds.findById(job.data.buildId);

  if (build?.processingStatus !== "queued" && build?.processingStatus !== "processing") {
    return;
  }

  if (build.buildType === "playwright") {
    await extractReplays(job.data.buildId, job.data.targets);
    return;
  }

  await extractBuild(
    job.data.buildId,
    job.data.targets,
    job.data.viewports,
    job.data.diffThreshold,
    job.data.unaffectedTargetIds,
    job.data.waitForTimeout,
    job.data.externalRequestAllowlist ?? null,
    job.data.screenshotStability,
    job.data.deviceScaleFactor,
    job.data.reducedMotion,
    job.data.diffHighlight ?? null,
  );
};

export const failed = async (job: ExtractJob, error?: Error): Promise<void> => {
  const reason = error?.cause instanceof Error ? error.cause : error;

  await failBuild(job.data.buildId, reason?.message, "extract_failed");
};
