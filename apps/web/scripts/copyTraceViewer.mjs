import { cp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

const playwright = createRequire(import.meta.url).resolve("playwright/package.json");
const playwrightCore = createRequire(playwright).resolve("playwright-core/package.json");
const source = path.join(path.dirname(playwrightCore), "lib/vite/traceViewer");
const destination = path.join(import.meta.dirname, "../public/trace-viewer");

await rm(destination, { recursive: true, force: true });
await cp(source, destination, { recursive: true });
