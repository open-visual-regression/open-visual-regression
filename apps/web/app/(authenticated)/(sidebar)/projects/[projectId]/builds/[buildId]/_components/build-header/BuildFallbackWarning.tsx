import type { BuildDetailSchema, StackedBuildFallbackReason } from "@ovr/api/contracts/builds";
import { Icon, TriangleAlertIcon } from "@ovr/ui/components/icon";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverTrigger,
} from "@ovr/ui/components/popover";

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
  <Popover>
    <PopoverTrigger
      openOnHover
      delay={0}
      aria-label={`why this build was compared to ${mainBranch}`}
      className="relative shrink-0 rounded-md text-ovr-amber after:absolute after:-inset-2 focus-visible:outline-2"
    >
      <Icon icon={TriangleAlertIcon} size={12} />
    </PopoverTrigger>
    <PopoverContent sideOffset={8} className="w-fit max-w-72">
      <PopoverDescription className="break-words">
        This build was compared to {mainBranch} because{" "}
        {describeFallback(baseBranch, fallbackReason)}.
      </PopoverDescription>
    </PopoverContent>
  </Popover>
);
