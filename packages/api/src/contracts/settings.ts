import { oc } from "@orpc/contract";
import { z } from "zod";

export const diffHighlightSchema = z.enum(["smart", "exact"]);

export type DiffHighlight = z.infer<typeof diffHighlightSchema>;

export const diffSettingsSchema = z.object({
  highlight: diffHighlightSchema,
});

export type DiffSettings = z.infer<typeof diffSettingsSchema>;

export const DEFAULT_DIFF_SETTINGS: DiffSettings = {
  highlight: "exact",
};

/** Falls back to the defaults for anything missing or invalid. */
export const storedDiffSettingsSchema = z
  .object({
    highlight: diffHighlightSchema.catch(DEFAULT_DIFF_SETTINGS.highlight),
  })
  .catch(DEFAULT_DIFF_SETTINGS);

export const getDiffSettingsContract = oc.output(z.object({ settings: diffSettingsSchema }));

export const updateDiffSettingsContract = oc.input(diffSettingsSchema).output(z.void());

/** Long enough for a sentence or two with a couple of inline links, since their urls count too. */
export const ANNOUNCEMENT_MESSAGE_MAX_LENGTH = 500;

/**
 * The message is Markdown, but only links are rendered: `[#ui-reviews](https://...)`.
 * Link urls must be http or https, which the server checks when the banner is saved.
 */
export const announcementBannerSchema = z.object({
  enabled: z.boolean(),
  message: z.string().trim().max(ANNOUNCEMENT_MESSAGE_MAX_LENGTH),
});

export type AnnouncementBanner = z.infer<typeof announcementBannerSchema>;

export const DEFAULT_ANNOUNCEMENT_BANNER: AnnouncementBanner = {
  enabled: false,
  message: "",
};

/** A banner can't be switched on without something to say. */
export const updateAnnouncementBannerInputSchema = announcementBannerSchema.refine(
  (banner) => !banner.enabled || banner.message.length > 0,
  { error: "add a message to show the banner", path: ["message"] },
);

/** Falls back to the defaults (banner off) for anything missing or invalid. */
export const storedAnnouncementBannerSchema = z
  .object({
    enabled: z.boolean().catch(DEFAULT_ANNOUNCEMENT_BANNER.enabled),
    message: z.string().catch(DEFAULT_ANNOUNCEMENT_BANNER.message),
  })
  .catch(DEFAULT_ANNOUNCEMENT_BANNER);

export const getAnnouncementBannerContract = oc.output(
  z.object({ banner: announcementBannerSchema }),
);

export const updateAnnouncementBannerContract = oc
  .input(updateAnnouncementBannerInputSchema)
  .output(z.void());

/** The same limit as a project's own check name. */
export const STATUS_CHECK_CONTEXT_MAX_LENGTH = 255;

/**
 * With `combined` on, a commit gets one status check, named `context`, for all of its projects'
 * builds instead of one per project. It stays pending until CI finalizes the commit.
 */
export const statusCheckSettingsSchema = z.object({
  combined: z.boolean(),
  context: z.string().trim().min(1).max(STATUS_CHECK_CONTEXT_MAX_LENGTH),
});

export type StatusCheckSettings = z.infer<typeof statusCheckSettingsSchema>;

export const DEFAULT_STATUS_CHECK_SETTINGS: StatusCheckSettings = {
  combined: false,
  context: "Open Visual Regression",
};

/** Falls back to the defaults (one status per project) for anything missing or invalid. */
export const storedStatusCheckSettingsSchema = z
  .object({
    combined: z.boolean().catch(DEFAULT_STATUS_CHECK_SETTINGS.combined),
    context: statusCheckSettingsSchema.shape.context.catch(DEFAULT_STATUS_CHECK_SETTINGS.context),
  })
  .catch(DEFAULT_STATUS_CHECK_SETTINGS);

export const getStatusCheckSettingsContract = oc.output(
  z.object({ settings: statusCheckSettingsSchema }),
);

export const updateStatusCheckSettingsContract = oc
  .input(statusCheckSettingsSchema)
  .output(z.void());

export const contract = {
  getDiffSettings: getDiffSettingsContract,
  updateDiffSettings: updateDiffSettingsContract,
  getAnnouncementBanner: getAnnouncementBannerContract,
  updateAnnouncementBanner: updateAnnouncementBannerContract,
  getStatusCheckSettings: getStatusCheckSettingsContract,
  updateStatusCheckSettings: updateStatusCheckSettingsContract,
} as const;
