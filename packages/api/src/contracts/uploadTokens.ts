import { oc } from "@orpc/contract";
import { z } from "zod";

export const exchangeUploadTokenInputSchema = z.object({
  // An OIDC token from an issuer in OVR_TRUSTED_ISSUERS, such as a GitHub Actions job's.
  token: z.string().min(1).max(16_384),
});

export const exchangeUploadTokenOutputSchema = z.object({
  token: z.string(),
  expiresAt: z.date(),
});

export const contract = {
  exchange: oc.input(exchangeUploadTokenInputSchema).output(exchangeUploadTokenOutputSchema),
} as const;
