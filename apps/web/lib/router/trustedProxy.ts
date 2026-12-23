"use server";

import { ORPCError } from "@orpc/client";

import { authServerClient } from "../auth";
import { trustedProxyRatelimitMiddleware } from "./middleware";
import { os } from "./os";

export const signIn = os.trustedProxy.signIn
  .use(trustedProxyRatelimitMiddleware)
  .handler(async ({ input, context }) => {
    const response = await authServerClient.signInTrustedProxy({
      callbackURL: input.callbackURL,
      headers: context.headers,
    });

    if (response.status === 404) {
      throw new ORPCError("NOT_FOUND");
    }

    const location = response.headers.get("location");

    if (!location) {
      throw new ORPCError("INTERNAL_SERVER_ERROR");
    }

    return { status: 302 as const, headers: { location } };
  })
  .actionable();
