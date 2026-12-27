import { writeFile } from "node:fs/promises";
import path from "node:path";

import { describe, expect, test } from "../../../__tests__/fixtures";
import { uploadArtifact } from "../artifact";

describe("uploadArtifact", () => {
  test("should wait for a large upload to finish", async ({
    advanceClock,
    dir,
    slowStorageServer,
  }) => {
    const tarballPath = path.join(dir, "artifact.tar.gz");
    await writeFile(tarballPath, "artifact");

    const upload = uploadArtifact(slowStorageServer.url, tarballPath);
    await slowStorageServer.uploadStarted();
    advanceClock(60_000);
    await slowStorageServer.finishUpload();

    await expect(upload).resolves.toBeUndefined();
  });
});
