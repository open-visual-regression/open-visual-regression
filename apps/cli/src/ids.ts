import { InvalidArgumentError } from "commander";

const ID_PATTERN = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const parseId = (value: string, resource: "build" | "snapshot"): string => {
  const [, idFromUrl] = value.match(new RegExp(`/${resource}s/([^/?#]+)`)) ?? [];
  const id = idFromUrl ?? value;

  if (!ID_PATTERN.test(id)) {
    throw new InvalidArgumentError(`Pass a ${resource} ID, or the ${resource}'s URL in OVR.`);
  }

  return id;
};

export const parseBuildId = (value: string): string => parseId(value, "build");

export const parseSnapshotId = (value: string): string => parseId(value, "snapshot");

export const parseSnapshotIds = (value: string, previous: string[] = []): string[] => [
  ...previous,
  parseSnapshotId(value),
];
