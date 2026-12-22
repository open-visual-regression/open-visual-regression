import { oc } from "@orpc/contract";
import { CronExpressionParser } from "cron-parser";
import { z } from "zod";

const isCronPattern = (pattern: string): boolean => {
  try {
    CronExpressionParser.parse(pattern);
    return true;
  } catch {
    return false;
  }
};

export const cronPatternSchema = z
  .string()
  .trim()
  .refine(isCronPattern, { error: "must be a valid cron pattern" });

export const flakyDetectionSettingsSchema = z.object({
  enabled: z.boolean(),
  cron: cronPatternSchema,
  windowBuilds: z.number().int().positive(),
});

export type FlakyDetectionSettings = z.infer<typeof flakyDetectionSettingsSchema>;

export const DEFAULT_FLAKY_DETECTION_SETTINGS: FlakyDetectionSettings = {
  enabled: false,
  cron: "0 7,19 * * *",
  windowBuilds: 30,
};

const { shape } = flakyDetectionSettingsSchema;

export const storedFlakyDetectionSettingsSchema = z
  .object({
    enabled: shape.enabled.catch(DEFAULT_FLAKY_DETECTION_SETTINGS.enabled),
    cron: shape.cron.catch(DEFAULT_FLAKY_DETECTION_SETTINGS.cron),
    windowBuilds: shape.windowBuilds.catch(DEFAULT_FLAKY_DETECTION_SETTINGS.windowBuilds),
  })
  .catch(DEFAULT_FLAKY_DETECTION_SETTINGS);

export const getFlakyDetectionOutputSchema = z.object({
  settings: flakyDetectionSettingsSchema,
  lastRunAt: z.iso.datetime().nullable(),
  nextRunAt: z.iso.datetime().nullable(),
  running: z.boolean(),
});

export type FlakyDetection = z.infer<typeof getFlakyDetectionOutputSchema>;

export const getFlakyDetectionContract = oc.output(getFlakyDetectionOutputSchema);

export const updateFlakyDetectionContract = oc.input(flakyDetectionSettingsSchema).output(z.void());

export const runFlakyDetectionContract = oc.output(z.void());

export const contract = {
  getFlakyDetection: getFlakyDetectionContract,
  updateFlakyDetection: updateFlakyDetectionContract,
  runFlakyDetection: runFlakyDetectionContract,
} as const;
