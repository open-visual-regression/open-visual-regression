import { readFile } from "node:fs/promises";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
};

export type Storybook = {
  name: string;
  origin: string;
  storyIds: string[];
  close: () => void;
};

/** Serves a built Storybook over http and lists its stories. */
export const serveStorybook = async (directory: string): Promise<Storybook> => {
  const root = path.resolve(directory);
  const server = http.createServer((request, response) => {
    const file = path.join(
      root,
      decodeURIComponent(new URL(request.url ?? "/", "http://x").pathname),
    );
    readFile(file).then(
      (body) => {
        response.writeHead(200, {
          "content-type": CONTENT_TYPES[path.extname(file)] ?? "application/octet-stream",
        });
        response.end(body);
      },
      () => {
        response.writeHead(404);
        response.end();
      },
    );
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const index = JSON.parse(await readFile(path.join(root, "index.json"), "utf8")) as {
    entries: Record<string, { id: string; type: string }>;
  };
  return {
    name: path.basename(path.dirname(root)),
    origin: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    storyIds: Object.values(index.entries)
      .filter((entry) => entry.type === "story")
      .map((entry) => entry.id),
    close: () => server.close(),
  };
};
