import { z } from "zod";

import { ANNOUNCEMENT_MESSAGE_MAX_LENGTH } from "@ovr/api/contracts/settings";

export const announcementBannerFormSchema = z
  .object({
    enabled: z.boolean(),
    message: z
      .string()
      .trim()
      .max(
        ANNOUNCEMENT_MESSAGE_MAX_LENGTH,
        `keep the message to ${ANNOUNCEMENT_MESSAGE_MAX_LENGTH} characters or fewer`,
      ),
  })
  .refine((values) => !values.enabled || values.message.length > 0, {
    error: "you must enter a message to show the banner",
    path: ["message"],
  });

export type AnnouncementBannerFormValues = z.infer<typeof announcementBannerFormSchema>;
