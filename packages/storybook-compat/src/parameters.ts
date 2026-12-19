import { z } from "zod";

export type OvrStoryParameterViewport =
  | string
  | { browser?: string; width: number; height?: number };

export const ALLOWED_HOST_PATTERN = /^(\*\.)?([^:]+)(?::(\d+))?$/;

const portSchema = z.coerce.number().int().min(1).max(65_535);

const allowedHostSchema = z
  .string()
  .trim()
  .toLowerCase()
  .refine(
    (entry) => {
      const [, , hostname, port] = ALLOWED_HOST_PATTERN.exec(entry) ?? [];
      return (
        z.hostname().safeParse(hostname).success &&
        (port === undefined || portSchema.safeParse(port).success)
      );
    },
    {
      error: (issue) =>
        `"${issue.input}" must be a host like example.com, example.com:8443 or *.example.com`,
    },
  );

export const blockExternalRequestsSchema = z.union([
  z.boolean(),
  z.object({ allow: z.array(allowedHostSchema).max(100) }),
]);

export type BlockExternalRequests = z.output<typeof blockExternalRequestsSchema>;

// null blocks nothing; [] blocks every external host.
export const toExternalRequestAllowlist = (
  blockExternalRequests: BlockExternalRequests | undefined,
): string[] | null => {
  if (blockExternalRequests === undefined || blockExternalRequests === false) {
    return null;
  }
  return blockExternalRequests === true ? [] : [...new Set(blockExternalRequests.allow)].sort();
};

export const screenshotStabilitySchema = z.enum(["auto", "always", "off"]);

export type ScreenshotStability = z.output<typeof screenshotStabilitySchema>;

export const DEFAULT_SCREENSHOT_STABILITY: ScreenshotStability = "auto";

export const reducedMotionSchema = z.boolean();

export const MAX_DEVICE_SCALE_FACTOR = 3;

export const DEFAULT_DEVICE_SCALE_FACTOR = 1;

// Two decimal places at most, to fit the database column.
export const deviceScaleFactorSchema = z
  .number()
  .min(1)
  .max(MAX_DEVICE_SCALE_FACTOR)
  .multipleOf(0.01);

/** How a diff image marks what changed: every pixel that differs, or each element that changed. */
export const diffHighlightSchema = z.enum(["exact", "smart"]);

export type DiffHighlight = z.output<typeof diffHighlightSchema>;

export const DEFAULT_DIFF_HIGHLIGHT: DiffHighlight = "exact";

export type OvrStoryDiffParameters = {
  threshold?: number;
  highlight?: DiffHighlight;
};

export type OvrStoryParameters = {
  viewports?: OvrStoryParameterViewport[];
  diff?: OvrStoryDiffParameters;
  /** Deprecated: use `diff.threshold`. */
  diffThreshold?: number;
  waitForTimeout?: number;
  blockExternalRequests?: BlockExternalRequests;
  screenshotStability?: ScreenshotStability;
  reducedMotion?: boolean;
  skip?: boolean;
};

/** Upper bound on `waitForTimeout`, so one story can't eat its whole capture job budget. */
export const MAX_WAIT_FOR_TIMEOUT_MS = 30_000;
