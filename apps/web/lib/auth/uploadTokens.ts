"server only";

import { hkdfSync, randomUUID } from "node:crypto";

import { jwtVerify, SignJWT } from "jose";

import { auth } from "./auth";
import { UPLOAD_TOKEN_PREFIX } from "./tokens";

// Upload tokens let a caller with no user behind it, such as a CI job, upload builds to any
// project in the organization. OVR signs them itself and stores nothing, so they're
// short-lived instead of revocable.

const ISSUER = "ovr";
const AUDIENCE = "ovr:upload";
const ALGORITHM = "HS256";

export const DEFAULT_UPLOAD_TOKEN_TTL_SECONDS = 15 * 60;

export type UploadTokenClaims = {
  organizationId: string;
  // Identifies the credential the token was issued for, so only it can retry its own uploads.
  uploader: string;
  // The git ref the credential vouched for, such as `refs/heads/main`, when it named one.
  ref?: string;
};

type IssueUploadTokenInput = UploadTokenClaims & {
  ttlSeconds?: number;
};

// Derived from better-auth's secret, so rotating `BETTER_AUTH_SECRET` also invalidates upload
// tokens, and a token can't be mistaken for anything else signed with that secret.
const signingKey = async (): Promise<Uint8Array> => {
  const { secret } = await auth.$context;
  return new Uint8Array(hkdfSync("sha256", secret, "", "ovr upload token", 32));
};

export const issueUploadToken = async ({
  organizationId,
  uploader,
  ref,
  ttlSeconds = DEFAULT_UPLOAD_TOKEN_TTL_SECONDS,
}: IssueUploadTokenInput): Promise<{ token: string; expiresAt: Date }> => {
  const now = Math.floor(Date.now() / 1000);
  const expiresAt = now + ttlSeconds;

  const jwt = await new SignJWT({ org: organizationId, ...(ref && { ref }) })
    .setProtectedHeader({ alg: ALGORITHM })
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setSubject(uploader)
    .setJti(randomUUID())
    .setIssuedAt(now)
    .setExpirationTime(expiresAt)
    .sign(await signingKey());

  return { token: `${UPLOAD_TOKEN_PREFIX}${jwt}`, expiresAt: new Date(expiresAt * 1000) };
};

export const isUploadToken = (token: string): boolean => token.startsWith(UPLOAD_TOKEN_PREFIX);

// Returns null for anything that isn't a valid, unexpired upload token.
export const verifyUploadToken = async (token: string): Promise<UploadTokenClaims | null> => {
  if (!isUploadToken(token)) {
    return null;
  }

  try {
    const { payload } = await jwtVerify(
      token.slice(UPLOAD_TOKEN_PREFIX.length),
      await signingKey(),
      {
        issuer: ISSUER,
        audience: AUDIENCE,
        algorithms: [ALGORITHM],
      },
    );

    if (typeof payload.org !== "string" || typeof payload.sub !== "string") {
      return null;
    }

    return {
      organizationId: payload.org,
      uploader: payload.sub,
      ...(typeof payload.ref === "string" && { ref: payload.ref }),
    };
  } catch {
    return null;
  }
};
