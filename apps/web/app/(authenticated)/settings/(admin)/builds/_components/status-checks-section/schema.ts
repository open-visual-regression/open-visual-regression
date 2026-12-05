import { z } from "zod";

import { STATUS_CHECK_CONTEXT_MAX_LENGTH } from "@ovr/api/contracts/settings";

export const statusChecksFormSchema = z.object({
  combined: z.boolean(),
  context: z
    .string()
    .trim()
    .min(1, "you must enter a check name")
    .max(
      STATUS_CHECK_CONTEXT_MAX_LENGTH,
      `keep the check name to ${STATUS_CHECK_CONTEXT_MAX_LENGTH} characters or fewer`,
    ),
});

export type StatusChecksFormValues = z.infer<typeof statusChecksFormSchema>;
