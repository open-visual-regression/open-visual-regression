import { execFileSync } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, realpath, rm } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";

import { test as vitest, vi } from "vitest";

export { describe, expect, vi } from "vitest";

type UnresponsiveServer = {
  url: string;
};

type StorageServer = {
  url: string;
};

type SlowStorageServer = {
  url: string;
  uploadStarted: () => Promise<void>;
  finishUpload: () => Promise<void>;
};

type UnknownProcedureServer = {
  url: string;
  requestCount: () => number;
};

type GitRepo = {
  dir: string;
  git: (...args: string[]) => string;
  commit: (message: string) => string;
  /** Points `origin/<branch>` at the current commit. */
  publish: (branch: string) => void;
};

type Fixtures = {
  advanceClock: (ms: number) => void;
  dir: string;
  repo: GitRepo;
  unresponsiveServer: UnresponsiveServer;
  storageServer: StorageServer;
  slowStorageServer: SlowStorageServer;
  unknownProcedureServer: UnknownProcedureServer;
};

// Keeps the developer's own git settings, such as commit signing, out of the tests.
const GIT_ENV = {
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_AUTHOR_NAME: "Test",
  GIT_AUTHOR_EMAIL: "test@example.com",
  GIT_COMMITTER_NAME: "Test",
  GIT_COMMITTER_EMAIL: "test@example.com",
};

const STORAGE_IMAGES = new Map([
  ["/project/baseline.png", "baseline image"],
  ["/project/diff.png", "diff image"],
  ["/project/new.png", "new image"],
]);

export const test = vitest.extend<Fixtures>({
  // eslint-disable-next-line no-empty-pattern
  advanceClock: async ({}, use) => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });

    await use((ms) => vi.advanceTimersByTime(ms));

    vi.useRealTimers();
  },
  // eslint-disable-next-line no-empty-pattern
  dir: async ({}, use) => {
    const dir = await realpath(await mkdtemp(path.join(tmpdir(), "ovr-cli-")));

    await use(dir);

    await rm(dir, { recursive: true, force: true });
  },
  repo: async ({ dir }, use) => {
    const git = (...args: string[]): string =>
      execFileSync("git", args, {
        cwd: dir,
        encoding: "utf-8",
        env: { ...process.env, ...GIT_ENV },
      }).trim();
    git("init", "-q", "-b", "main");

    await use({
      dir,
      git,
      commit: (message) => {
        git("commit", "-q", "--allow-empty", "-m", message);
        return git("rev-parse", "HEAD");
      },
      publish: (branch) => {
        git("update-ref", `refs/remotes/origin/${branch}`, "HEAD");
      },
    });
  },
  // eslint-disable-next-line no-empty-pattern
  unresponsiveServer: async ({}, use) => {
    const server = createServer(() => undefined);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address() as AddressInfo;

    await use({ url: `http://127.0.0.1:${port}` });

    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  },
  // eslint-disable-next-line no-empty-pattern
  storageServer: async ({}, use) => {
    const server = createServer((request, response) => {
      const image = STORAGE_IMAGES.get(request.url ?? "");
      response.writeHead(image ? 200 : 404, { "content-type": "image/png" }).end(image);
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address() as AddressInfo;

    await use({ url: `http://127.0.0.1:${port}` });

    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  },
  // eslint-disable-next-line no-empty-pattern
  slowStorageServer: async ({}, use) => {
    const server = createServer();
    const upload = once(server, "request") as Promise<[IncomingMessage, ServerResponse]>;
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address() as AddressInfo;

    await use({
      url: `http://127.0.0.1:${port}`,
      uploadStarted: async () => {
        await upload;
      },
      finishUpload: async () => {
        const [, response] = await upload;
        response.end();
      },
    });

    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  },
  // eslint-disable-next-line no-empty-pattern
  unknownProcedureServer: async ({}, use) => {
    let requests = 0;
    const server = createServer((_, response) => {
      requests += 1;
      response.writeHead(404, { "x-ovr-version": "0.10.0" }).end();
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address() as AddressInfo;

    await use({ url: `http://127.0.0.1:${port}`, requestCount: () => requests });

    await new Promise<void>((resolve) => server.close(() => resolve()));
  },
});
