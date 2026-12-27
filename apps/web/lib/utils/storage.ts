import type { BuildStatus, BuildType } from "@ovr/api/contracts/builds";

export const getStoragePath = (path: string | null) => (path ? `/api/storage/${path}` : null);

export const getTraceViewerPath = (snapshotId: string) =>
  `/trace-viewer/index.html?trace=/api/trace/${snapshotId}`;

type StorybookBuild = { id: string; project: { id: string } };

// The project's current baseline build links to the stable baseline Storybook, so links copied
// from it keep following the baseline. Every other build links to its own Storybook.
export const getStorybookPath = (build: StorybookBuild, baselineBuildId: string | null) =>
  build.id === baselineBuildId
    ? `/api/baseline/${build.project.id}/storybook/index.html`
    : `/api/storybook/${build.id}/index.html`;

export const getStorybookStoryPath = (
  build: StorybookBuild,
  baselineBuildId: string | null,
  storyId: string,
) => `${getStorybookPath(build, baselineBuildId)}?path=/story/${encodeURIComponent(storyId)}`;

type HostedStorybookBuild = { buildType: BuildType; status: BuildStatus };

export const hasHostedStorybook = (build: HostedStorybookBuild) =>
  build.buildType === "storybook" &&
  build.status !== "queued" &&
  build.status !== "processing" &&
  build.status !== "error";
