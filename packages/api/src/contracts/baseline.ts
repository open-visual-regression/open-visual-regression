import { oc } from "@orpc/contract";
import { z } from "zod";

const redirectOutputSchema = z.object({
  status: z.literal(302),
  headers: z.object({
    location: z.string(),
    "cache-control": z.string(),
  }),
});

export const getBaselineBuildRedirectInputSchema = z.object({
  projectId: z.uuidv7(),
});

export const getBaselineBuildRedirectContract = oc
  .route({ method: "GET", path: "/{projectId}", outputStructure: "detailed" })
  .input(getBaselineBuildRedirectInputSchema)
  .output(redirectOutputSchema);

export const getBaselineStorybookFileInputSchema = z.object({
  projectId: z.uuidv7(),
  path: z.string().min(1),
});

export const getBaselineStorybookFileOutputSchema = z.object({
  status: z.literal(200),
  headers: z.object({
    "content-type": z.string(),
    "cache-control": z.string(),
    etag: z.string(),
  }),
  body: z.custom<ReadableStream>(),
});

export const getBaselineStorybookFileContract = oc
  .route({ method: "GET", path: "/{projectId}/storybook/{+path}", outputStructure: "detailed" })
  .input(getBaselineStorybookFileInputSchema)
  .output(getBaselineStorybookFileOutputSchema);

export const contract = {
  getBuild: getBaselineBuildRedirectContract,
  getStorybookFile: getBaselineStorybookFileContract,
} as const;
