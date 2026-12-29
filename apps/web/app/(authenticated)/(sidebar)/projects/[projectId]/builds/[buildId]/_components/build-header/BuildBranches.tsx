import { type BuildDetailSchema } from "@ovr/api/contracts/builds";
import { ArrowLeftIcon, GitBranchIcon, Icon } from "@ovr/ui/components/icon";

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
  const isStacked = comparison !== null && comparison.fallbackReason === null;
  const branch = isStacked ? comparison.baseBranch : mainBranch;
  const branchUrl = isStacked ? comparison.baseBranchUrl : mainBranchUrl;
  const build = isStacked ? comparison.build : baseBuild;

  return build
    ? {
        branch,
        commit: build.commitSha.slice(0, 7),
        href: `/projects/${project.id}/builds/${build.id}`,
        external: false,
      }
    : { branch, commit: null, href: branchUrl, external: true };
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
      className="flex min-w-0 basis-full flex-wrap items-center gap-1.5 md:basis-auto"
    >
      <GitPill
        icon={GitBranchIcon}
        href={base.href}
        external={base.external}
        className="max-w-full md:max-w-[42ch]"
      >
        <span className="truncate">{base.branch}</span>{" "}
        {base.commit ? <span className="shrink-0">@ {base.commit}</span> : null}
      </GitPill>
      {build.comparison?.build ? (
        <BuildStatusBadge status={build.comparison.build.status} size="sm" />
      ) : null}
      <Icon icon={ArrowLeftIcon} size={10} className="shrink-0 text-ovr-fg-secondary" />
      {branchPill}
    </div>
  );
};
