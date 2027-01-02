import { type BuildDetailSchema } from "@ovr/api/contracts/builds";
import { ArrowLeftIcon, GitBranchIcon, HourglassIcon, Icon } from "@ovr/ui/components/icon";

import { BuildBaseNote } from "./BuildBaseNote";
import { BuildFallbackWarning } from "./BuildFallbackWarning";
import { GitPill } from "./GitPill";

type BranchesBuild = Pick<
  BuildDetailSchema,
  "project" | "branch" | "branchUrl" | "mainBranch" | "mainBranchUrl" | "baseBuild" | "parent"
>;

export type BuildBranchesProps = {
  build: BranchesBuild;
};

const getBase = ({ project, mainBranch, mainBranchUrl, baseBuild, parent }: BranchesBuild) => {
  const isComparedWithParent = parent?.fallbackReason === null;
  const branch = isComparedWithParent ? (parent.build?.branch ?? parent.branch) : mainBranch;
  const branchUrl = isComparedWithParent ? parent.branchUrl : mainBranchUrl;
  const build = isComparedWithParent ? parent.build : baseBuild;

  return build
    ? {
        branch,
        commit: build.commitSha.slice(0, 7),
        href: `/projects/${project.id}/builds/${build.id}`,
        external: false,
      }
    : { branch, commit: null, href: branchUrl, external: true };
};

/** The build a branch build was compared against, then its own branch. */
export const BuildBranches = ({ build }: BuildBranchesProps) => {
  const branchPill = (
    <GitPill
      icon={GitBranchIcon}
      href={build.branchUrl}
      external
      className="max-w-full md:max-w-[32ch]"
    >
      <span className="truncate">{build.branch}</span>
    </GitPill>
  );

  if (build.branch === build.mainBranch) {
    return branchPill;
  }

  const base = getBase(build);
  const baseLabel = base.commit ? `${base.branch} @ ${base.commit}` : base.branch;

  return (
    <div
      role="group"
      aria-label={`${build.branch} compared to ${baseLabel}`}
      className="flex min-w-0 basis-full items-center gap-1.5 md:basis-auto"
    >
      <GitPill
        icon={GitBranchIcon}
        href={base.href}
        external={base.external}
        className="max-w-1/2 shrink-0 md:max-w-[32ch]"
      >
        <span className="truncate">{baseLabel}</span>
      </GitPill>
      {build.parent?.fallbackReason ? (
        <BuildFallbackWarning
          mainBranch={build.mainBranch}
          baseBranch={build.parent.branch}
          fallbackReason={build.parent.fallbackReason}
        />
      ) : null}
      {build.parent?.status === "waiting" ? (
        <BuildBaseNote
          icon={HourglassIcon}
          label="why this build is waiting"
          className="text-ovr-fg-secondary"
        >
          This build is waiting for the {build.parent.branch} build&apos;s snapshots to compare to.
        </BuildBaseNote>
      ) : null}
      <Icon icon={ArrowLeftIcon} size={10} className="shrink-0 text-ovr-fg-secondary" />
      {branchPill}
    </div>
  );
};
