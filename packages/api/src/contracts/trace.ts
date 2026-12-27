import { oc } from "@orpc/contract";
import { z } from "zod";

export const getTraceInputSchema = z.object({
  snapshotId: z.uuidv7(),
});

export const getTraceOutputSchema = z.object({
  status: z.literal(200),
  headers: z.object({
    "content-type": z.string(),
    "cache-control": z.string(),
  }),
  body: z.custom<ReadableStream>(),
});

export const getTraceContract = oc
  .route({ method: "GET", path: "/{snapshotId}", outputStructure: "detailed" })
  .input(getTraceInputSchema)
  .output(getTraceOutputSchema);

export const contract = {
  getTrace: getTraceContract,
} as const;
