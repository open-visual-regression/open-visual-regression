import Link from "next/link";

import { type BuildSchema } from "@ovr/api/contracts/builds";
import { Typography } from "@ovr/ui/components/typography";
import { cn } from "@ovr/ui/lib/utils";

import { BUILD_STATUS_BORDER_CLASS, BuildStatusBadge } from "@/lib/components/BuildStatus";
import { MetadataDot } from "@/lib/components/metadata-dot/MetadataDot";
import { RunBadge } from "@/lib/components/RunBadge";
import { TruncatedText } from "@/lib/components/truncated-text/TruncatedText";
import { formatBuildTimingBreakdown } from "@/lib/utils/buildTimings";
import { formatDuration, formatRelativeDateTime } from "@/lib/utils/date";

type BuildRowProps = {
  build: BuildSchema;
};

export const BuildRow = ({ build }: BuildRowProps) => {
  const shortSha = build.commitSha.slice(0, 7);

  return (
    <li>
      <Link
        href={`/projects/${build.project.id}/builds/${build.id}`}
        className={cn(
          "flex min-w-0 flex-col border-l-3 py-2.5 pr-4 pl-3 no-underline transition-colors",
          "hover:bg-ovr-hover focus-visible:bg-ovr-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ovr-accent",
          BUILD_STATUS_BORDER_CLASS[build.status],
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          <BuildStatusBadge status={build.status} buildType={build.buildType} size="sm" />
          <RunBadge runNumber={build.runNumber} size="sm" />
          {build.name ? (
            <TruncatedText as={Typography} className="min-w-0 max-w-none w-full flex-1">
              {build.name}
            </TruncatedText>
          ) : null}
        </div>
        <div className="flex flex-row flex-wrap items-center gap-x-1.5 gap-y-0">
          <TruncatedText as={Typography} variant="body-muted">
            {build.author ?? "unknown"}
          </TruncatedText>
          <MetadataDot />
          <TruncatedText as={Typography} variant="body-muted">
            {build.project.name}
          </TruncatedText>
          <MetadataDot />
          <TruncatedText as={Typography} variant="body-muted">
            {build.branch}
          </TruncatedText>
          <MetadataDot />
          <TruncatedText as={Typography} variant="body-muted">
            {shortSha}
          </TruncatedText>
          <MetadataDot />
          <TruncatedText as={Typography} variant="body-muted">
            {formatRelativeDateTime(new Date(build.createdAt))}
          </TruncatedText>
          {build.durationMs ? (
            <>
              <MetadataDot />
              <TruncatedText
                as={Typography}
                variant="body-muted"
                title={formatBuildTimingBreakdown(build)}
              >
                took {formatDuration(build.durationMs)}
              </TruncatedText>
            </>
          ) : null}
        </div>
      </Link>
    </li>
  );
};
