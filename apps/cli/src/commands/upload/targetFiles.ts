import { readFile } from "node:fs/promises";
import path from "node:path";

import type { TargetSchema } from "@ovr/api/contracts/builds";
import type { StoryTarget } from "@ovr/storybook-compat/manifest";
import { getStoryLines } from "@ovr/storybook-compat/storyLines";

import { getRepoRoot, listTrackedFiles } from "../../git";

type ResolveTargetFilesInput = {
  targets: StoryTarget[];
  cwd: string;
  log?: (message: string) => void;
};

export type TargetFile = {
  /** Where the file is on disk. */
  absolutePath: string;
  /** Where the file is in the repository. */
  file: string;
};

type ResolvedTargetFiles = {
  targets: TargetSchema[];
  files: TargetFile[];
};

type FileTargets = TargetFile & { targets: StoryTarget[] };

type ResolvedFile = TargetFile & { lines: Map<string, number> };

const describeError = (error: unknown): string =>
  error instanceof Error ? error.message.split("\n")[0]! : String(error);

const toTarget = ({ id, title, name }: StoryTarget): TargetSchema => ({ id, title, name });

const resolveFile = async ({
  absolutePath,
  file,
  targets,
}: FileTargets): Promise<ResolvedFile | null> => {
  const source = await readFile(absolutePath, "utf-8").catch(() => null);
  if (source === null) {
    return null;
  }

  const lines = getStoryLines({ file, source, storyIds: targets.map(({ id }) => id) });
  return { absolutePath, file, lines };
};

export const resolveTargetFiles = async ({
  targets,
  cwd,
  log = console.log,
}: ResolveTargetFilesInput): Promise<ResolvedTargetFiles> => {
  try {
    const [repoRoot, trackedFiles] = await Promise.all([getRepoRoot(cwd), listTrackedFiles(cwd)]);
    const tracked = new Set(trackedFiles);
    const resolved = new Map<string, ResolvedFile>();

    for (const importPath of new Set(targets.map((target) => target.importPath))) {
      const absolutePath = path.resolve(cwd, importPath);
      const file = path.relative(repoRoot, absolutePath).split(path.sep).join("/");
      const resolvedFile = tracked.has(file)
        ? await resolveFile({
            absolutePath,
            file,
            targets: targets.filter((target) => target.importPath === importPath),
          })
        : null;

      if (resolvedFile) {
        resolved.set(importPath, resolvedFile);
      }
    }

    return {
      targets: targets.map((target) => {
        const resolvedFile = resolved.get(target.importPath);
        const line = resolvedFile?.lines.get(target.id);

        return {
          ...toTarget(target),
          ...(resolvedFile && { file: resolvedFile.file }),
          ...(line && { line }),
        };
      }),
      files: [...resolved.values()].map(({ absolutePath, file }) => ({ absolutePath, file })),
    };
  } catch (error) {
    log(
      `Snapshots won't link to their code: could not list the files in git (${describeError(error)}).`,
    );
    return { targets: targets.map(toTarget), files: [] };
  }
};
