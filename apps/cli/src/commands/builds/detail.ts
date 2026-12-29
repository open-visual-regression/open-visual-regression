import type { BuildDetailSchema, StackedBuildFallbackReason } from "@ovr/api/contracts/builds";

import { formatKeyValueRows } from "../../table";

export type BuildDetailFields = {
  id: string;
  status: string;
  branch: string;
  commitSha: string;
  pullRequestNumber: number | null;
  pullRequestUrl: string | null;
  project: string;
  name: string | null;
  author: string | null;
  createdAt: string;
  errorMessage: string | null;
  canceledBy: string | null;
  parent: BuildDetailSchema["parent"];
};

const describeFallback = (
  baseBranch: string,
  fallbackReason: StackedBuildFallbackReason,
): string => {
  switch (fallbackReason) {
    case "ref_not_found":
      return `the upload couldn't find ${baseBranch}`;
    case "not_stacked":
      return `the commit isn't based on ${baseBranch}`;
    case "build_failed":
      return `the ${baseBranch} build failed or was canceled`;
    case "not_built":
      return `${baseBranch} had no build`;
    case "timed_out":
      return `the ${baseBranch} build wasn't uploaded in time`;
  }
};

const formatParent = ({
  branch: baseBranch,
  status,
  fallbackReason,
  build,
}: NonNullable<BuildDetailSchema["parent"]>): string | null => {
  if (status === "waiting") {
    return `waiting for the ${baseBranch} build`;
  }

  if (fallbackReason) {
    return `the main branch, because ${describeFallback(baseBranch, fallbackReason)}`;
  }

  return build ? `${build.branch} @ ${build.commitSha.slice(0, 7)} (${build.id})` : null;
};

export const formatBuildDetail = (build: BuildDetailFields): string => {
  const rows: [string, string][] = [
    ["Build", build.id],
    ["Status", build.status],
    ["Branch", build.branch],
    ["Commit", build.commitSha],
    ["Project", build.project],
    ["Name", build.name ?? ""],
    ["Author", build.author ?? ""],
    ["Created", build.createdAt],
  ];

  if (build.pullRequestNumber) {
    rows.push(["Pull request", build.pullRequestUrl ?? String(build.pullRequestNumber)]);
  }

  if (build.errorMessage) {
    rows.push(["Error", build.errorMessage]);
  }

  if (build.canceledBy) {
    rows.push(["Canceled by", build.canceledBy]);
  }

  const comparedWith = build.parent && formatParent(build.parent);

  if (comparedWith) {
    rows.push(["Compared with", comparedWith]);
  }

  return formatKeyValueRows(rows);
};

export const formatBuildOutput = (build: BuildDetailSchema, json: boolean | undefined): string => {
  if (json) {
    return JSON.stringify(build, null, 2);
  }

  return formatBuildDetail({
    id: build.id,
    status: build.status,
    branch: build.branch,
    commitSha: build.commitSha,
    pullRequestNumber: build.pullRequestNumber,
    pullRequestUrl: build.pullRequestUrl,
    project: build.project.name,
    name: build.name,
    author: build.author,
    createdAt: build.createdAt,
    errorMessage: build.errorMessage,
    canceledBy: build.canceledBy,
    parent: build.parent,
  });
};
