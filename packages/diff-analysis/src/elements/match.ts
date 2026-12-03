import diffSequences from "@jest/diff-sequences";

import type { ElementTree } from "./tree";

/** Which baseline box each current box is, and back, -1 where there's none. */
export type ElementMatch = { currentOf: Int32Array; baselineOf: Int32Array };

/** The positions at which two lists line up wherever `same` holds, like a line diff. */
const commonPositions = (
  baselineLength: number,
  currentLength: number,
  same: (baseline: number, current: number) => boolean,
): [number, number][] => {
  const pairs: [number, number][] = [];
  diffSequences(baselineLength, currentLength, same, (count, baseline, current) => {
    for (let offset = 0; offset < count; offset++) {
      pairs.push([baseline + offset, current + offset]);
    }
  });
  return pairs;
};

/**
 * Matches the boxes of two layouts top down. Each pair's children are lined up
 * like lines of a code diff: first those identical inside, then, between them,
 * boxes of the same kind, which are the same element changed.
 */
export const matchElements = (baseline: ElementTree, current: ElementTree): ElementMatch => {
  const currentOf = new Int32Array(baseline.nodes.length).fill(-1);
  const baselineOf = new Int32Array(current.nodes.length).fill(-1);

  const matchLists = (baselineList: number[], currentList: number[]): void => {
    const exact = commonPositions(
      baselineList.length,
      currentList.length,
      (a, b) => baseline.nodes[baselineList[a]!]!.hash === current.nodes[currentList[b]!]!.hash,
    );
    const bounds: [number, number][] = [
      [-1, -1],
      ...exact,
      [baselineList.length, currentList.length],
    ];
    const loose = bounds.slice(1).flatMap(([baselineEnd, currentEnd], gap) => {
      const [baselineStart, currentStart] = bounds[gap]!.map((position) => position + 1) as [
        number,
        number,
      ];
      return commonPositions(
        baselineEnd - baselineStart,
        currentEnd - currentStart,
        (a, b) =>
          baseline.nodes[baselineList[baselineStart + a]!]!.kindKey ===
          current.nodes[currentList[currentStart + b]!]!.kindKey,
      ).map(([a, b]): [number, number] => [baselineStart + a, currentStart + b]);
    });

    [...exact, ...loose].forEach(([a, b]) => {
      const before = baselineList[a]!;
      const after = currentList[b]!;
      currentOf[before] = after;
      baselineOf[after] = before;
      matchLists(baseline.nodes[before]!.children, current.nodes[after]!.children);
    });
  };

  matchLists(baseline.roots, current.roots);
  return { currentOf, baselineOf };
};
