import { z } from "zod";

// Max snapshots sharing one browser per capture-group job.
const CAPTURE_GROUP_SIZE = z.coerce
  .number()
  .int()
  .positive()
  .catch(10)
  .parse(process.env.OVR_CAPTURE_GROUP_SIZE);

type GroupableSnapshot = {
  id: string;
  targetId: string;
  browser: string;
  viewportWidth: number;
  viewportHeight: number;
  externalRequestAllowlist: string[] | null;
};

export type CaptureGroup = {
  browser: string;
  externalRequestAllowlist: string[] | null;
  snapshotIds: string[];
};

const compareSnapshots = (a: GroupableSnapshot, b: GroupableSnapshot): number =>
  a.targetId.localeCompare(b.targetId) ||
  a.viewportWidth - b.viewportWidth ||
  a.viewportHeight - b.viewportHeight ||
  a.id.localeCompare(b.id);

const toStories = (snapshots: GroupableSnapshot[]): GroupableSnapshot[][] =>
  snapshots.reduce<GroupableSnapshot[][]>((stories, snapshot) => {
    const last = stories.at(-1);
    return last?.[0]?.targetId === snapshot.targetId
      ? [...stories.slice(0, -1), [...last, snapshot]]
      : [...stories, [snapshot]];
  }, []);

const chunkByStory = (stories: GroupableSnapshot[][], size: number): GroupableSnapshot[][] =>
  stories.reduce<GroupableSnapshot[][]>((chunks, story) => {
    const last = chunks.at(-1);
    return last && last.length + story.length <= size
      ? [...chunks.slice(0, -1), [...last, ...story]]
      : [...chunks, story];
  }, []);

export const toCaptureGroups = (snapshots: GroupableSnapshot[]): CaptureGroup[] => {
  const byPage = snapshots.reduce((groups, snapshot) => {
    const { browser, externalRequestAllowlist } = snapshot;
    const key = JSON.stringify([browser, externalRequestAllowlist]);
    const group = groups.get(key) ?? { browser, externalRequestAllowlist, snapshots: [] };
    groups.set(key, { ...group, snapshots: [...group.snapshots, snapshot] });
    return groups;
  }, new Map<string, Omit<CaptureGroup, "snapshotIds"> & { snapshots: GroupableSnapshot[] }>());

  return Array.from(byPage.values()).flatMap(({ snapshots: pageSnapshots, ...page }) =>
    chunkByStory(toStories([...pageSnapshots].sort(compareSnapshots)), CAPTURE_GROUP_SIZE).map(
      (group) => ({ ...page, snapshotIds: group.map(({ id }) => id) }),
    ),
  );
};
