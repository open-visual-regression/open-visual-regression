import path from "node:path";

import type { TargetSchema } from "@ovr/api/contracts/builds";
import type { StoryTarget } from "@ovr/storybook-compat/manifest";

import { getRepoRoot, listTrackedFiles } from "../../git";

type ResolveTargetFilesInput = {
  targets: StoryTarget[];
  cwd: string;
  log?: (message: string) => void;
};

const describeError = (error: unknown): string =>
  error instanceof Error ? error.message.split("\n")[0]! : String(error);

const toTarget = ({ id, title, name }: StoryTarget): TargetSchema => ({ id, title, name });

export const resolveTargetFiles = async ({
  targets,
  cwd,
  log = console.log,
}: ResolveTargetFilesInput): Promise<TargetSchema[]> => {
  try {
    const [repoRoot, trackedFiles] = await Promise.all([getRepoRoot(cwd), listTrackedFiles(cwd)]);
    const tracked = new Set(trackedFiles);

    return targets.map((target) => {
      const file = path
        .relative(repoRoot, path.resolve(cwd, target.importPath))
        .split(path.sep)
        .join("/");

      return { ...toTarget(target), ...(tracked.has(file) && { file }) };
    });
  } catch (error) {
    log(
      `Snapshots won't link to their code: could not list the files in git (${describeError(error)}).`,
    );
    return targets.map(toTarget);
  }
};
