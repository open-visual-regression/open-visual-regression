"use server";

import { authenticatedMiddleware, organizationBuildMiddleware } from "./middleware";
import { os } from "./os";
import { readStorybookFile } from "./utils/storybookFile";

export const getStorybookFile = os.storybook.getStorybookFile
  .use(authenticatedMiddleware)
  .use(organizationBuildMiddleware)
  .handler(async ({ input, context }) => {
    const { contentType, body } = await readStorybookFile(context.build, input.path);

    return {
      status: 200 as const,
      headers: {
        "content-type": contentType,
        "cache-control": "public, max-age=31536000, immutable",
      },
      body,
    };
  })
  .actionable();
