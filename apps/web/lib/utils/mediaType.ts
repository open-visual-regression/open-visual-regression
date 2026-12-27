import type { BuildType } from "@ovr/api/contracts/builds";
import type { MediaType } from "@ovr/api/contracts/snapshots";

export const getBuildMediaType = (buildType: BuildType): MediaType =>
  buildType === "playwright" ? "video" : "image";
