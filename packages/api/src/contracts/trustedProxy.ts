import { oc } from "@orpc/contract";
import { z } from "zod";

export const trustedProxySignInInputSchema = z.object({
  callbackURL: z.string().optional(),
});

export const trustedProxySignInOutputSchema = z.object({
  status: z.literal(302),
  headers: z.object({ location: z.string() }),
});

export const contract = {
  signIn: oc
    .route({ method: "GET", path: "/sign-in/trusted-proxy", outputStructure: "detailed" })
    .input(trustedProxySignInInputSchema)
    .output(trustedProxySignInOutputSchema),
} as const;
