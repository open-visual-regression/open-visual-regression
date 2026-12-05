import { oc } from "@orpc/contract";
import { z } from "zod";

export const finalizeInputSchema = z.object({
  commitSha: z.string().min(1).max(64),
});

export const finalizeOutputSchema = z.object({
  // Builds the commit's combined status check covers, and the repositories it's posted to.
  buildCount: z.number().int().nonnegative(),
  repositoryCount: z.number().int().nonnegative(),
});

export type FinalizeOutput = z.infer<typeof finalizeOutputSchema>;

export const finalizeContract = oc.input(finalizeInputSchema).output(finalizeOutputSchema);

export const contract = {
  finalize: finalizeContract,
} as const;
