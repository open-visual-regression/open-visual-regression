import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import * as tar from "tar";

import { storage } from "@ovr/storage";

/** A Storybook whose stories all render the same page. */
export const IFRAME_HTML = await readFile(
  path.join(path.dirname(fileURLToPath(import.meta.url)), "__tests__/html/iframe-static.html"),
  "utf-8",
);

export const writeStorybookBuildMarkers = async (dir: string): Promise<void> => {
  await writeFile(path.join(dir, "index.json"), JSON.stringify({ v: 5, entries: {} }));
  await writeFile(path.join(dir, "project.json"), JSON.stringify({ storybookVersion: "10.5.10" }));
};

export const uploadArtifactWithIframe = async (
  artifactPath: string,
  iframeHtml: string,
  // Other files to serve next to iframe.html, keyed by file name.
  files: Record<string, Buffer> = {},
): Promise<void> => {
  const sourceDir = await mkdtemp(path.join(tmpdir(), "ovr-snapshot-fixture-"));

  try {
    await writeFile(path.join(sourceDir, "iframe.html"), iframeHtml);
    for (const [name, contents] of Object.entries(files)) {
      await writeFile(path.join(sourceDir, name), contents);
    }
    await writeStorybookBuildMarkers(sourceDir);

    const tarballPath = path.join(sourceDir, "..", `${path.basename(sourceDir)}.tar.gz`);
    await tar.create({ gzip: true, file: tarballPath, cwd: sourceDir }, ["."]);
    const tarball = await readFile(tarballPath);
    await rm(tarballPath, { force: true });

    await storage.uploadFile(artifactPath, tarball, "application/gzip");
  } finally {
    await rm(sourceDir, { recursive: true, force: true });
  }
};

/**
 * A page that loads a square photo each time it renders. Each size is used once, except the last,
 * and null fails to load.
 */
export type PhotoPage = (sizes: (number | null)[]) => string;

// eslint-disable-next-line no-empty-pattern
export const photoPageFixture = async ({}, use: (photoPage: PhotoPage) => Promise<void>) => {
  const remaining: (number | null)[] = [];
  const server = http.createServer((_req, res) => {
    const size = remaining.length > 1 ? remaining.shift() : remaining[0];
    res.writeHead(size ? 200 : 503, {
      "Content-Type": "image/svg+xml",
      "Cache-Control": "no-store",
    });
    res.end(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="100%" height="100%"/></svg>`,
    );
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/photo.svg`;

  await use((sizes) => {
    remaining.splice(0, remaining.length, ...sizes);
    return IFRAME_HTML.replace(
      "_render(payload) {",
      `_render(payload) {
          document.body.append(Object.assign(new Image(), { src: "${url}" }));`,
    );
  });

  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
};
