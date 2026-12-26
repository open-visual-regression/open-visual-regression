import { parseSync } from "oxc-parser";

type GetStoryLinesInput = {
  file: string;
  source: string;
  storyIds: string[];
};

// Storybook adds dashes and drops symbols when it turns an export name into a story ID.
const toComparableName = (name: string): string =>
  name.toLowerCase().replaceAll(/[^\p{L}\p{N}]/gu, "");

const getLineNumber = (source: string, offset: number): number =>
  source.slice(0, offset).split("\n").length;

/** The line each story is exported on. Stories that can't be found are left out. */
export const getStoryLines = ({
  file,
  source,
  storyIds,
}: GetStoryLinesInput): Map<string, number> => {
  const { module } = parseSync(file, source);
  const lines = new Map(
    module.staticExports
      .flatMap(({ entries }) => entries)
      .flatMap(({ exportName, isType }) =>
        exportName.kind === "Name" && exportName.name !== null && !isType
          ? [[toComparableName(exportName.name), getLineNumber(source, exportName.start!)] as const]
          : [],
      ),
  );

  return new Map(
    storyIds.flatMap((storyId) => {
      const line = lines.get(toComparableName(storyId.split("--").at(-1)!));
      return line ? [[storyId, line] as const] : [];
    }),
  );
};
