import { access, mkdir, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { describe, expect, test } from "../../../__tests__/fixtures";
import { readReplays, withReplayFiles } from "../replays";

type ReportedStatus = "expected" | "unexpected" | "flaky" | "skipped";

type TestInput = {
  title: string;
  status?: ReportedStatus;
  projectName?: string;
  error?: string;
  tries: string[][];
};

const ATTACHMENTS: Record<string, { name: string; contentType: string }> = {
  ".webm": { name: "video", contentType: "video/webm" },
  ".png": { name: "screenshot", contentType: "image/png" },
  ".zip": { name: "trace", contentType: "application/zip" },
};

const writeAttachment = async (dir: string, file: string) => {
  const attachmentPath = path.join(dir, file);
  await mkdir(path.dirname(attachmentPath), { recursive: true });
  await writeFile(attachmentPath, file);

  return { ...ATTACHMENTS[path.extname(file)], path: attachmentPath };
};

const toSpec = async (
  dir: string,
  { title, status = "expected", projectName = "chromium", error, tries }: TestInput,
) => ({
  title,
  file: "checkout.spec.ts",
  tests: [
    {
      projectName,
      status,
      results: await Promise.all(
        tries.map(async (files) => ({
          status: error ? "failed" : "passed",
          errors: error ? [{ message: error }] : [],
          startTime: "2026-12-26T10:00:00.000Z",
          duration: 4200,
          attachments: await Promise.all(files.map((file) => writeAttachment(dir, file))),
        })),
      ),
    },
  ],
});

const writeReport = async (dir: string, tests: TestInput[], errors: { message: string }[] = []) => {
  const reportPath = path.join(dir, "report.json");
  await writeFile(
    reportPath,
    JSON.stringify({
      suites: [
        {
          title: "checkout.spec.ts",
          file: "checkout.spec.ts",
          specs: [],
          suites: [
            {
              title: "Checkout",
              specs: await Promise.all(tests.map((input) => toSpec(dir, input))),
            },
          ],
        },
      ],
      errors,
    }),
  );

  return reportPath;
};

describe("replays", () => {
  describe("readReplays", () => {
    test("should describe each replay by its test, browser and run time, with its end picture and trace", async ({
      dir,
    }) => {
      const reportPath = await writeReport(dir, [
        {
          title: "pays by card",
          tries: [["pay/video.webm", "pay/test-finished-1.png", "pay/trace.zip"]],
        },
      ]);

      expect(await readReplays(reportPath)).toEqual({
        replays: [
          {
            id: expect.stringMatching(/^[0-9a-f]{64}$/),
            title: "checkout/Checkout",
            name: "pays by card",
            browser: "chromium",
            startedAt: "2026-12-26T10:00:00.000Z",
            completedAt: "2026-12-26T10:00:04.200Z",
            videoPath: path.join(dir, "pay/video.webm"),
            screenshotPath: path.join(dir, "pay/test-finished-1.png"),
            tracePath: path.join(dir, "pay/trace.zip"),
          },
        ],
        failedTests: [],
        testsWithoutVideo: 0,
        errors: [],
      });
    });

    test("should use the last try of a test that passed on a retry", async ({ dir }) => {
      const reportPath = await writeReport(dir, [
        {
          title: "pays by card",
          status: "flaky",
          tries: [["first/video.webm"], ["retry/video.webm"]],
        },
      ]);

      const { replays } = await readReplays(reportPath);

      expect(replays).toMatchObject([{ videoPath: path.join(dir, "retry/video.webm") }]);
    });

    test("should use the first tab's video when a test opens several", async ({ dir }) => {
      const reportPath = await writeReport(dir, [
        { title: "pays by card", tries: [["video.webm", "video-1.webm"]] },
      ]);

      const { replays } = await readReplays(reportPath);

      expect(replays).toMatchObject([{ videoPath: path.join(dir, "video.webm") }]);
    });

    test("should keep a test's id when other Playwright projects run it too", async ({ dir }) => {
      const reportPath = await writeReport(dir, [
        { title: "pays by card", tries: [["video.webm"]] },
      ]);
      const alone = await readReplays(reportPath);

      await writeReport(dir, [
        { title: "pays by card", projectName: "firefox", tries: [["firefox/video.webm"]] },
        { title: "pays by card", tries: [["video.webm"]] },
      ]);
      const together = await readReplays(reportPath);

      expect(together.replays.map(({ browser }) => browser)).toEqual(["firefox", "chromium"]);
      expect(together.replays[1]!.id).toBe(alone.replays[0]!.id);
    });

    test("should keep the last run of a repeated test", async ({ dir }) => {
      const reportPath = await writeReport(dir, [
        { title: "pays by card", tries: [["first/video.webm"]] },
        { title: "pays by card", tries: [["second/video.webm"]] },
      ]);

      const { replays, testsWithoutVideo } = await readReplays(reportPath);

      expect(replays).toMatchObject([{ videoPath: path.join(dir, "second/video.webm") }]);
      expect(testsWithoutVideo).toBe(0);
    });

    test("should count the tests without a video, leaving out skipped ones", async ({ dir }) => {
      const reportPath = await writeReport(dir, [
        { title: "pays by card", tries: [["video.webm"]] },
        { title: "calls the API", tries: [[]] },
        { title: "pays by invoice", status: "skipped", tries: [[]] },
      ]);

      const { replays, testsWithoutVideo } = await readReplays(reportPath);

      expect(replays).toHaveLength(1);
      expect(testsWithoutVideo).toBe(1);
    });

    test("should keep a failed test with its video and the reason it failed", async ({ dir }) => {
      const reportPath = await writeReport(dir, [
        { title: "pays by card", tries: [["video.webm"]] },
        {
          title: "pays by invoice",
          status: "unexpected",
          error: "\u001b[31mExpected: visible\u001b[39m",
          tries: [["failed/video.webm", "failed/test-failed-1.png"]],
        },
      ]);

      const { replays, failedTests } = await readReplays(reportPath);

      expect(replays[1]).toMatchObject({
        videoPath: path.join(dir, "failed/video.webm"),
        screenshotPath: path.join(dir, "failed/test-failed-1.png"),
        errorMessage: "Expected: visible",
      });
      expect(failedTests).toEqual(["[chromium] › checkout.spec.ts › Checkout › pays by invoice"]);
    });

    test("should keep a failed test that has no video", async ({ dir }) => {
      const reportPath = await writeReport(dir, [
        { title: "calls the API", status: "unexpected", error: "Expected: 200", tries: [[]] },
      ]);

      const { replays, testsWithoutVideo } = await readReplays(reportPath);

      expect(replays).toMatchObject([{ videoPath: null, errorMessage: "Expected: 200" }]);
      expect(testsWithoutVideo).toBe(0);
    });

    test("should refuse a run that stopped before any test", async ({ dir }) => {
      const reportPath = await writeReport(
        dir,
        [],
        [{ message: "Cannot find module './checkout'" }],
      );

      await expect(readReplays(reportPath)).rejects.toThrow("Cannot find module './checkout'");
    });

    test("should refuse a run without videos and says how to turn them on", async ({ dir }) => {
      const reportPath = await writeReport(dir, [{ title: "pays by card", tries: [[]] }]);

      await expect(readReplays(reportPath)).rejects.toThrow("Turn on `video`");
    });

    test("should refuse a report whose videos are gone", async ({ dir }) => {
      const reportPath = await writeReport(dir, [
        { title: "pays by card", tries: [["video.webm"]] },
      ]);
      await rm(path.join(dir, "video.webm"));

      await expect(readReplays(reportPath)).rejects.toThrow(path.join(dir, "video.webm"));
    });

    test("should refuse a file that isn't a Playwright report", async ({ dir }) => {
      const reportPath = path.join(dir, "report.json");
      await writeFile(reportPath, "<html></html>");

      await expect(readReplays(reportPath)).rejects.toThrow("Playwright's JSON reporter");
    });
  });

  describe("withReplayFiles", () => {
    test("should gather the files to upload, then remove them", async ({ dir }) => {
      const reportPath = await writeReport(dir, [
        {
          title: "pays by card",
          tries: [["a/video.webm", "a/test-finished-1.png", "a/trace.zip"]],
        },
        { title: "pays by invoice", tries: [["b/video.webm"]] },
      ]);
      const { replays } = await readReplays(reportPath);

      const uploaded = await withReplayFiles(replays, async (uploadDir, files) => ({
        uploadDir,
        files,
        entries: await readdir(uploadDir),
      }));

      expect(uploaded.files).toMatchObject([
        { name: "pays by card", videoFile: "0.webm", imageFile: "0.png", traceFile: "0.zip" },
        { name: "pays by invoice", videoFile: "1.webm" },
      ]);
      expect(uploaded.entries.sort()).toEqual(["0.png", "0.webm", "0.zip", "1.webm"]);
      await expect(access(uploaded.uploadDir)).rejects.toThrow("ENOENT");
    });
  });
});
