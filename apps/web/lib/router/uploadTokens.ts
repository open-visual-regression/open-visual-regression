"use server";

import { ORPCError } from "@orpc/client";

import { dbClient } from "@ovr/db/client";
import { createLogger } from "@ovr/logger";

import { UntrustedTokenError, verifyTrustedToken } from "../auth/trustedIssuers";
import { issueUploadToken } from "../auth/uploadTokens";
import { os } from "./os";

const logger = createLogger("upload-tokens");

// A job needs one token per upload, plus one each time a long --wait outlives it. This is far
// above that, and stops a leaked OIDC token from minting upload tokens in a loop. It's counted
// per web process.
const EXCHANGES_PER_MINUTE = 30;
const exchanges = new Map<string, { windowStart: number; count: number }>();

const allowExchange = (uploader: string): boolean => {
  const now = Date.now();

  for (const [key, entry] of exchanges) {
    if (now - entry.windowStart >= 60_000) {
      exchanges.delete(key);
    }
  }

  const entry = exchanges.get(uploader) ?? { windowStart: now, count: 0 };
  entry.count += 1;
  exchanges.set(uploader, entry);

  return entry.count <= EXCHANGES_PER_MINUTE;
};

export const exchange = os.uploadTokens.exchange
  .handler(async ({ input }) => {
    let identity;
    try {
      identity = await verifyTrustedToken(input.token);
    } catch (error) {
      if (error instanceof UntrustedTokenError) {
        throw new ORPCError(error.reason === "invalid" ? "UNAUTHORIZED" : "FORBIDDEN", {
          message: error.message,
        });
      }

      throw error;
    }

    if (!allowExchange(identity.uploader)) {
      throw new ORPCError("TOO_MANY_REQUESTS");
    }

    const organization = await dbClient.organizations.getOrganization();

    if (!organization) {
      throw new ORPCError("PRECONDITION_FAILED", { message: "OVR hasn't been set up yet" });
    }

    const { token, expiresAt } = await issueUploadToken({
      organizationId: organization.id,
      uploader: identity.uploader,
      ...(identity.ref && { ref: identity.ref }),
    });

    logger.info(
      { issuer: identity.issuer, subject: identity.subject, ref: identity.ref ?? null },
      "issued an upload token",
    );

    return { token, expiresAt };
  })
  .actionable();
