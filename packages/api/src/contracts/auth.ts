import { oc } from "@orpc/contract";
import { z } from "zod";

export const signInInputSchema = z.object({
  email: z.email("invalid email address"),
  password: z.string().min(1, "you must enter your password"),
});

export type SignInInputSchema = z.infer<typeof signInInputSchema>;

export const contract = {
  signIn: oc.input(signInInputSchema),
  signOut: oc,
} as const;
