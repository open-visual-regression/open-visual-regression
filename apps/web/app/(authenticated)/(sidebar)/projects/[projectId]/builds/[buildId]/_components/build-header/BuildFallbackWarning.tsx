import type { BuildDetailSchema, StackedBuildFallbackReason } from "@ovr/api/contracts/builds";
import { TriangleAlertIcon } from "@ovr/ui/components/icon";

import { BuildBaseNote } from "./BuildBaseNote";

const describeFallback = (
  baseBranch: string,
  fallbackReason: StackedBuildFallbackReason,
): string => {
  switch (fallbackReason) {
    case "ref_not_found":
      return `the upload couldn't find ${baseBranch}`;
    case "not_stacked":
      return `its commit isn't based on ${baseBranch}`;
    case "build_failed":
      return `the ${baseBranch} build failed or was canceled`;
    case "not_built":
      return `${baseBranch} doesn't have a build`;
    case "timed_out":
      return `the ${baseBranch} build wasn't uploaded in time`;
  }
};

export type BuildFallbackWarningProps = {
  mainBranch: BuildDetailSchema["mainBranch"];
  baseBranch: string;
  fallbackReason: StackedBuildFallbackReason;
};

export const BuildFallbackWarning = ({
  mainBranch,
  baseBranch,
  fallbackReason,
}: BuildFallbackWarningProps) => (
  <BuildBaseNote
    icon={TriangleAlertIcon}
    label={`why this build was compared to ${mainBranch}`}
    className="text-ovr-amber"
  >
    This build was compared to {mainBranch} because {describeFallback(baseBranch, fallbackReason)}.
  </BuildBaseNote>
);
