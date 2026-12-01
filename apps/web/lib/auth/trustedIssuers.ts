"server only";

import {
  createRemoteJWKSet,
  decodeJwt,
  errors as joseErrors,
  jwtVerify,
  type JWTPayload,
  type JWTVerifyGetKey,
} from "jose";
import { z } from "zod";

// Trusted issuers let something that holds an OIDC token from an issuer OVR trusts, like a
// GitHub Actions or GitLab CI job, exchange it for an upload token instead of storing an API
// key. They're configured with OVR_TRUSTED_ISSUERS, a JSON array of issuers.

export const TRUSTED_ISSUERS_ENV_VAR = "OVR_TRUSTED_ISSUERS";

const ALGORITHMS = [
  "RS256",
  "RS384",
  "RS512",
  "PS256",
  "PS384",
  "PS512",
  "ES256",
  "ES384",
  "ES512",
] as const;

const claimValueSchema = z.union([z.string().min(1), z.array(z.string().min(1)).min(1)]);

const issuerSchema = z
  .object({
    issuer: z.url({ error: "must be a URL" }),
    // How to read the token's git ref and run: `github` and `gitlab` know their claims. For any
    // other issuer, `refClaim` names a claim holding `refs/heads/<branch>`.
    provider: z.enum(["github", "gitlab", "generic"]).default("generic"),
    // Defaults to BASE_URL.
    audience: z.string().min(1).optional(),
    // Defaults to the one the issuer's OIDC discovery document lists.
    jwksUrl: z.url({ error: "must be a URL" }).optional(),
    algorithms: z.array(z.enum(ALGORITHMS)).min(1).default(["RS256", "ES256"]),
    // Claims the token must have, each with one value or a list of allowed values. Required,
    // because an issuer like GitHub's signs tokens for every repository on GitHub.
    claims: z
      .record(z.string().min(1), claimValueSchema, {
        error: "must have claims the token has to match, such as repository_owner",
      })
      .refine((claims) => Object.keys(claims).length > 0, {
        error: "must have at least one claim, such as repository_owner",
      }),
    refClaim: z.string().min(1).optional(),
  })
  .strict();

export type TrustedIssuer = z.infer<typeof issuerSchema>;

const trustedIssuersSchema = z.array(issuerSchema);

export class InvalidTrustedIssuersConfigError extends Error {
  constructor(detail: string) {
    super(`${TRUSTED_ISSUERS_ENV_VAR} ${detail}`);
    this.name = "InvalidTrustedIssuersConfigError";
  }
}

const parseTrustedIssuers = (value: string | undefined): TrustedIssuer[] => {
  if (!value?.trim()) {
    return [];
  }

  let json: unknown;
  try {
    json = JSON.parse(value);
  } catch {
    throw new InvalidTrustedIssuersConfigError("must be valid JSON");
  }

  const result = trustedIssuersSchema.safeParse(json);

  if (!result.success) {
    const issue = result.error.issues[0]!;
    const where = issue.path.length > 0 ? ` at ${issue.path.join(".")}` : "";
    throw new InvalidTrustedIssuersConfigError(`${issue.message}${where}`);
  }

  return result.data;
};

let parsed: { raw: string | undefined; issuers: TrustedIssuer[] } | undefined;

export const getTrustedIssuers = (): TrustedIssuer[] => {
  const raw = process.env[TRUSTED_ISSUERS_ENV_VAR];

  if (!parsed || parsed.raw !== raw) {
    parsed = { raw, issuers: parseTrustedIssuers(raw) };
  }

  return parsed.issuers;
};

export const assertTrustedIssuersConfig = (): void => {
  getTrustedIssuers();
};

const withoutTrailingSlash = (url: string) => url.replace(/\/+$/, "");

const defaultAudience = () => withoutTrailingSlash(process.env.BASE_URL ?? "http://localhost:3000");

export class UntrustedTokenError extends Error {
  constructor(
    message: string,
    readonly reason: "invalid" | "not-allowed",
  ) {
    super(message);
    this.name = "UntrustedTokenError";
  }
}

// Keys are only ever fetched for configured issuers, never for whatever issuer a token names.
const keySets = new Map<string, Promise<JWTVerifyGetKey>>();

const discoverJwksUrl = async (issuer: string): Promise<string> => {
  const response = await fetch(`${withoutTrailingSlash(issuer)}/.well-known/openid-configuration`);

  if (!response.ok) {
    throw new Error(`OIDC discovery for ${issuer} failed with status ${response.status}`);
  }

  const { jwks_uri: jwksUri } = (await response.json()) as { jwks_uri?: unknown };

  if (typeof jwksUri !== "string") {
    throw new Error(`OIDC discovery for ${issuer} has no jwks_uri`);
  }

  return jwksUri;
};

const getKeySet = (config: TrustedIssuer): Promise<JWTVerifyGetKey> => {
  const cacheKey = `${config.issuer} ${config.jwksUrl ?? ""}`;
  const cached = keySets.get(cacheKey);

  if (cached) {
    return cached;
  }

  // createRemoteJWKSet caches the keys and limits how often it refetches them.
  const keySet = (
    config.jwksUrl ? Promise.resolve(config.jwksUrl) : discoverJwksUrl(config.issuer)
  ).then((url) => createRemoteJWKSet(new URL(url)));
  keySets.set(cacheKey, keySet);
  keySet.catch(() => keySets.delete(cacheKey));

  return keySet;
};

const findIssuer = (token: string): TrustedIssuer => {
  let issuer: string | undefined;
  try {
    issuer = decodeJwt(token).iss;
  } catch {
    throw new UntrustedTokenError("this isn't a JWT", "invalid");
  }

  const config = issuer
    ? getTrustedIssuers().find(
        (candidate) => withoutTrailingSlash(candidate.issuer) === withoutTrailingSlash(issuer),
      )
    : undefined;

  if (!config) {
    throw new UntrustedTokenError(
      `OVR doesn't trust tokens from ${issuer ?? "this issuer"}`,
      "not-allowed",
    );
  }

  return config;
};

const claimAsString = (value: unknown): string | undefined =>
  typeof value === "string" || typeof value === "number" || typeof value === "boolean"
    ? String(value)
    : undefined;

const checkClaims = (config: TrustedIssuer, payload: JWTPayload) => {
  for (const [claim, allowed] of Object.entries(config.claims)) {
    const actual = claimAsString(payload[claim]);
    const allowedValues = Array.isArray(allowed) ? allowed : [allowed];

    if (actual === undefined || !allowedValues.includes(actual)) {
      throw new UntrustedTokenError(
        `this token's ${claim} (${actual ?? "missing"}) isn't one OVR trusts`,
        "not-allowed",
      );
    }
  }
};

// Events that run a branch's own, already-merged code. A pull_request_target run has
// ref=refs/heads/main but can run a pull request's code, so it doesn't count.
const GITHUB_BRANCH_EVENTS = new Set(["push", "workflow_dispatch", "schedule"]);

// The branch the token vouches for, as refs/heads/<branch>, when the token proves the job runs
// that branch's own code. Main-branch builds become baselines, so only these can upload them.
const readRef = (config: TrustedIssuer, payload: JWTPayload): string | undefined => {
  const ref = claimAsString(payload.ref);

  switch (config.provider) {
    case "github":
      return ref?.startsWith("refs/heads/") && GITHUB_BRANCH_EVENTS.has(String(payload.event_name))
        ? ref
        : undefined;
    case "gitlab":
      return ref && payload.ref_type === "branch" ? `refs/heads/${ref}` : undefined;
    case "generic": {
      const value = config.refClaim ? claimAsString(payload[config.refClaim]) : undefined;
      return value?.startsWith("refs/heads/") ? value : undefined;
    }
  }
};

// Identifies the job the token was issued to, so the same job can retry its own uploads after
// exchanging a fresh token, and no other job can.
const readUploader = (config: TrustedIssuer, payload: JWTPayload): string => {
  const run =
    config.provider === "github"
      ? `${claimAsString(payload.run_id)}.${claimAsString(payload.run_attempt)}`
      : config.provider === "gitlab"
        ? claimAsString(payload.job_id)
        : undefined;

  return [withoutTrailingSlash(config.issuer), payload.sub, run].filter(Boolean).join(" ");
};

export type VerifiedIdentity = {
  issuer: string;
  subject: string;
  uploader: string;
  ref?: string;
};

export const verifyTrustedToken = async (token: string): Promise<VerifiedIdentity> => {
  const config = findIssuer(token);
  const audience = config.audience ?? defaultAudience();

  let payload: JWTPayload;
  try {
    ({ payload } = await jwtVerify(token, await getKeySet(config), {
      issuer: [withoutTrailingSlash(config.issuer), `${withoutTrailingSlash(config.issuer)}/`],
      audience: [withoutTrailingSlash(audience), `${withoutTrailingSlash(audience)}/`],
      algorithms: config.algorithms,
      requiredClaims: ["sub", "exp"],
    }));
  } catch (error) {
    if (error instanceof joseErrors.JWTClaimValidationFailed && error.claim === "aud") {
      throw new UntrustedTokenError(`this token's audience isn't ${audience}`, "invalid");
    }

    if (error instanceof joseErrors.JOSEError) {
      throw new UntrustedTokenError(`this token isn't valid: ${error.message}`, "invalid");
    }

    throw error;
  }

  checkClaims(config, payload);

  const ref = readRef(config, payload);

  return {
    issuer: config.issuer,
    subject: payload.sub!,
    uploader: readUploader(config, payload),
    ...(ref && { ref }),
  };
};
