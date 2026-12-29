import { type BuildDetailSchema } from "@ovr/api/contracts/builds";
import { ArrowLeftIcon, GitBranchIcon, Icon } from "@ovr/ui/components/icon";
import { cn } from "@ovr/ui/lib/utils";

import { BuildStatusBadge } from "@/lib/components/BuildStatus";

import { GitPill } from "./GitPill";

type BranchesBuild = Pick<
  BuildDetailSchema,
  "project" | "branch" | "branchUrl" | "mainBranch" | "mainBranchUrl" | "baseBuild" | "comparison"
>;

export type BuildBranchesProps = {
  build: BranchesBuild;
};

const getBase = ({ project, mainBranch, mainBranchUrl, baseBuild, comparison }: BranchesBuild) => {
  const stackedOn = comparison?.fallbackReason === null ? comparison : null;
  const branch = stackedOn ? stackedOn.baseBranch : mainBranch;
  const branchUrl = stackedOn ? stackedOn.baseBranchUrl : mainBranchUrl;
  const build = stackedOn ? stackedOn.build : baseBuild;
  const isStacked = stackedOn !== null;

  return build
    ? {
        branch,
        isStacked,
        commit: build.commitSha.slice(0, 7),
        href: `/projects/${project.id}/builds/${build.id}`,
        external: false,
      }
    : { branch, isStacked, commit: null, href: branchUrl, external: true };
};

// Like a pull request's base and head branches: a branch build shows the build it was compared
// against, then its own branch.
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
      className={cn(
        "flex min-w-0 basis-full items-center gap-1.5 md:basis-auto",
        base.isStacked && "flex-wrap",
      )}
    >
      <GitPill
        icon={GitBranchIcon}
        href={base.href}
        external={base.external}
        className={base.isStacked ? "max-w-full md:max-w-[42ch]" : "shrink-0"}
      >
        {base.isStacked && base.commit ? (
          <>
            <span className="truncate">{base.branch}</span>{" "}
            <span className="shrink-0">@ {base.commit}</span>
          </>
        ) : (
          <span className="truncate">{baseLabel}</span>
        )}
      </GitPill>
      {build.comparison?.build ? (
        <BuildStatusBadge status={build.comparison.build.status} size="sm" />
      ) : null}
      <Icon icon={ArrowLeftIcon} size={10} className="shrink-0 text-ovr-fg-secondary" />
      {branchPill}
    </div>
  );
};
