"use server";

import { ORPCError } from "@orpc/client";
import { isAPIError } from "better-auth/api";
import { redirect } from "next/navigation";

import { authServerClient } from "../auth";
import { getSignOutUrl } from "../auth/config";
import { localAuthMiddleware, signInRatelimitMiddleware } from "./middleware";
import { os } from "./os";

export const signIn = os.auth.signIn
  .use(localAuthMiddleware)
  .use(signInRatelimitMiddleware)
  .handler(async ({ input, context }) => {
    const [error] = await authServerClient.signIn({
      email: input.email,
      password: input.password,
      headers: context.headers,
    });

    if (isAPIError(error)) {
      throw new ORPCError("UNAUTHORIZED", { message: error.message });
    }

    if (error) {
      throw error;
    }
  })
  .actionable();

export const signOut = os.auth.signOut
  .handler(async ({ context }) => {
    const [error] = await authServerClient.signOut({ headers: context.headers });

    if (error) {
      throw error;
    }

    // Next re-renders the current page after the cookies change, which would send an SSO user
    // back through sign-in. Redirecting from here skips that render.
    redirect(getSignOutUrl());
  })
  .actionable();
