import { existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { createJiti } from "jiti";

import { createBuildInputSchema } from "@ovr/api/contracts/builds";
import {
  DEFAULT_DEVICE_SCALE_FACTOR,
  DEFAULT_SCREENSHOT_STABILITY,
  MAX_DEVICE_SCALE_FACTOR,
  MAX_WAIT_FOR_TIMEOUT_MS,
  blockExternalRequestsSchema,
  deviceScaleFactorSchema,
  diffHighlightSchema,
  reducedMotionSchema,
  screenshotStabilitySchema,
  type BlockExternalRequests,
  type DiffHighlight,
  type ScreenshotStability,
} from "@ovr/storybook-compat/parameters";

import type { OvrConfig, Viewport as ConfigViewport } from "./defineConfig";

export const getApiKey = (): string => {
  const apiKey = process.env.OVR_API_KEY;

  if (!apiKey) {
    console.error("Error: OVR_API_KEY environment variable is required.");
    process.exit(1);
  }

  return apiKey;
};

export type ResolvedViewport = {
  name: string;
  browser: "chromium" | "firefox" | "webkit";
  viewportWidth: number;
  viewportHeight?: number;
  default?: boolean;
};

const DEFAULT_VIEWPORTS: ResolvedViewport[] = [
  { name: "default", browser: "chromium", viewportWidth: 1280 },
];

const CONFIG_FILENAMES = ["ovr.config.ts", "ovr.config.js", "ovr.config.mjs"];

const findConfigPath = (cwd: string, configPath?: string): string | undefined => {
  if (configPath) {
    const resolved = path.resolve(cwd, configPath);
    if (!existsSync(resolved)) {
      throw new Error(`ovr.config: config file not found at "${resolved}"`);
    }
    return resolved;
  }

  return CONFIG_FILENAMES.map((filename) => path.join(cwd, filename)).find((file) =>
    existsSync(file),
  );
};

export const loadOvrConfig = async (
  cwd: string,
  configPath?: string,
): Promise<OvrConfig | undefined> => {
  const resolvedConfigPath = findConfigPath(cwd, configPath);

  if (!resolvedConfigPath) {
    return undefined;
  }

  const jiti = createJiti(pathToFileURL(path.join(cwd, "/")).href);
  const loaded = await jiti.import<{ default: OvrConfig }>(resolvedConfigPath);
  return loaded.default;
};

export const resolveServerUrl = (config: OvrConfig | undefined, override?: string): string => {
  const serverUrl = override ?? config?.serverUrl;

  if (!serverUrl) {
    throw new Error('No server URL provided. Pass --server-url or set "serverUrl" in ovr.config.');
  }

  return serverUrl;
};

export const loadServerUrl = async (
  cwd: string = process.cwd(),
  override?: string,
  configPath?: string,
): Promise<string> => resolveServerUrl(await loadOvrConfig(cwd, configPath), override);

export const getServerUrl = async (
  cwd: string,
  override: string | undefined,
  configPath?: string,
): Promise<string> => {
  try {
    return await loadServerUrl(cwd, override, configPath);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
};

export const resolveProject = (
  config: OvrConfig | undefined,
  override?: string,
): string | undefined => {
  const project = override ?? config?.project;
  const result = createBuildInputSchema.shape.projectId.safeParse(project);

  if (!result.success) {
    throw new Error(
      `"${project}" isn't a project ID. Copy it from the project's URL in OVR, e.g. /projects/<project-id>.`,
    );
  }

  return result.data;
};

export const DEFAULT_DIFF_THRESHOLD = 0.05;

export const resolveDiffThreshold = (config: OvrConfig | undefined): number => {
  const threshold = config?.diff?.threshold;
  const deprecated = config?.diffThreshold;

  if (threshold !== undefined && deprecated !== undefined) {
    throw new Error(`ovr.config: set "diff.threshold" only. "diffThreshold" is deprecated`);
  }

  if (deprecated !== undefined) {
    console.warn(`ovr.config: "diffThreshold" is deprecated. Use "diff.threshold" instead.`);
  }

  const value = threshold ?? deprecated;
  const key = threshold === undefined ? "diffThreshold" : "diff.threshold";

  if (value === undefined) {
    return DEFAULT_DIFF_THRESHOLD;
  }

  if (typeof value !== "number" || !(value > 0 && value <= 1)) {
    throw new Error(`ovr.config: "${key}" must be greater than 0 and at most 1`);
  }

  return value;
};

export const resolveDiffHighlight = (config: OvrConfig | undefined): DiffHighlight | undefined => {
  const result = diffHighlightSchema.optional().safeParse(config?.diff?.highlight);

  if (!result.success) {
    throw new Error(`ovr.config: "diff.highlight" must be "exact" or "smart"`);
  }

  return result.data;
};

export const loadDiffThreshold = async (
  cwd: string = process.cwd(),
  configPath?: string,
): Promise<number> => resolveDiffThreshold(await loadOvrConfig(cwd, configPath));

export const resolveWaitForTimeout = (config: OvrConfig | undefined): number => {
  const waitForTimeout = config?.waitForTimeout;

  if (waitForTimeout === undefined) {
    return 0;
  }

  if (
    !Number.isInteger(waitForTimeout) ||
    waitForTimeout < 0 ||
    waitForTimeout > MAX_WAIT_FOR_TIMEOUT_MS
  ) {
    throw new Error(
      `ovr.config: "waitForTimeout" must be a whole number of milliseconds from 0 to ${MAX_WAIT_FOR_TIMEOUT_MS}`,
    );
  }

  return waitForTimeout;
};

export const resolveBlockExternalRequests = (
  config: OvrConfig | undefined,
): BlockExternalRequests | undefined => {
  const result = blockExternalRequestsSchema.optional().safeParse(config?.blockExternalRequests);

  if (!result.success) {
    throw new Error(`ovr.config: "blockExternalRequests" ${result.error.issues[0]?.message}`);
  }

  return result.data;
};

export const resolveScreenshotStability = (config: OvrConfig | undefined): ScreenshotStability => {
  const result = screenshotStabilitySchema
    .default(DEFAULT_SCREENSHOT_STABILITY)
    .safeParse(config?.screenshotStability);

  if (!result.success) {
    throw new Error(`ovr.config: "screenshotStability" must be "auto", "always" or "off"`);
  }

  return result.data;
};

export const resolveReducedMotion = (config: OvrConfig | undefined): boolean => {
  const result = reducedMotionSchema.default(false).safeParse(config?.reducedMotion);

  if (!result.success) {
    throw new Error(`ovr.config: "reducedMotion" must be true or false`);
  }

  return result.data;
};

export const resolveUploadCode = (config: OvrConfig | undefined): boolean => {
  const uploadCode = config?.uploadCode ?? true;

  if (typeof uploadCode !== "boolean") {
    throw new Error(`ovr.config: "uploadCode" must be true or false`);
  }

  return uploadCode;
};

export const resolveDeviceScaleFactor = (config: OvrConfig | undefined): number => {
  const result = deviceScaleFactorSchema
    .default(DEFAULT_DEVICE_SCALE_FACTOR)
    .safeParse(config?.deviceScaleFactor);

  if (!result.success) {
    throw new Error(
      `ovr.config: "deviceScaleFactor" must be a number from 1 to ${MAX_DEVICE_SCALE_FACTOR}, with at most two decimal places`,
    );
  }

  return result.data;
};

export const resolveViewports = (config: OvrConfig | undefined): ResolvedViewport[] => {
  const viewports = config?.viewports;
  const defaultViewports = config?.defaultViewports;

  if (!viewports || viewports.length === 0) {
    return DEFAULT_VIEWPORTS;
  }

  const names = new Set(viewports.map((viewport) => viewport.name));

  if (names.size !== viewports.length) {
    throw new Error(`ovr.config: "viewports" names must be unique`);
  }

  if (defaultViewports) {
    const unknown = defaultViewports.filter((name) => !names.has(name));
    if (unknown.length > 0) {
      throw new Error(
        `ovr.config: "defaultViewports" references unknown viewport(s): ${unknown.join(", ")}`,
      );
    }
  }

  return viewports.map((viewport: ConfigViewport) => ({
    name: viewport.name,
    browser: viewport.browser ?? "chromium",
    viewportWidth: viewport.width,
    ...(viewport.height !== undefined && { viewportHeight: viewport.height }),
    ...(defaultViewports && { default: defaultViewports.includes(viewport.name) }),
  }));
};

export const loadViewports = async (
  cwd: string = process.cwd(),
  configPath?: string,
): Promise<ResolvedViewport[]> => resolveViewports(await loadOvrConfig(cwd, configPath));
