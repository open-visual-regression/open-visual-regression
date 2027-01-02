import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it, vi } from "vitest";

import { DEFAULT_DIFF_THRESHOLD, loadDiffThreshold } from "../config";

const writeConfig = async (contents: string): Promise<string> => {
  const dir = await mkdtemp(path.join(tmpdir(), "ovr-cli-config-"));
  await writeFile(path.join(dir, "ovr.config.mjs"), contents);
  return dir;
};

describe("loadDiffThreshold", () => {
  it("should use the default diff threshold when no config file exists", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ovr-cli-config-"));

    try {
      expect(await loadDiffThreshold(dir)).toBe(DEFAULT_DIFF_THRESHOLD);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("should use the default diff threshold when the config omits 'diffThreshold'", async () => {
    const dir = await writeConfig(`export default { viewports: [{ width: 1280 }] };`);

    try {
      expect(await loadDiffThreshold(dir)).toBe(DEFAULT_DIFF_THRESHOLD);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("should still use the deprecated 'diffThreshold', with a warning", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const dir = await writeConfig(`export default { diffThreshold: 0.2 };`);

    try {
      expect(await loadDiffThreshold(dir)).toBe(0.2);
      expect(warn).toHaveBeenCalledWith(
        'ovr.config: "diffThreshold" is deprecated. Use "diff.threshold" instead.',
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("should use the config's 'diff.threshold' when set", async () => {
    const dir = await writeConfig(`export default { diff: { threshold: 0.3 } };`);

    try {
      expect(await loadDiffThreshold(dir)).toBe(0.3);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("should throw a clear error when both 'diff.threshold' and 'diffThreshold' are set", async () => {
    const dir = await writeConfig(
      `export default { diff: { threshold: 0.2 }, diffThreshold: 0.1 };`,
    );

    try {
      await expect(loadDiffThreshold(dir)).rejects.toThrow(
        'ovr.config: set "diff.threshold" only. "diffThreshold" is deprecated',
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("should throw a clear error when 'diffThreshold' is out of range", async () => {
    const dir = await writeConfig(`export default { diffThreshold: 1.5 };`);

    try {
      await expect(loadDiffThreshold(dir)).rejects.toThrow(/diffThreshold/i);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("should throw a clear error when 'diff.threshold' is below what the server accepts", async () => {
    const dir = await writeConfig(`export default { diff: { threshold: 0.005 } };`);

    try {
      await expect(loadDiffThreshold(dir)).rejects.toThrow(
        'ovr.config: "diff.threshold" must be between 0.01 and 1',
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
