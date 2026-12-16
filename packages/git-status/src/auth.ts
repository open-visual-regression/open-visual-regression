import type { GitAuthType, GitProvider } from "@ovr/db/schema";

import { githubAppAuth } from "./authMethods/githubApp";
import type { AuthMethod, IntegrationAuth, ResolvedToken } from "./authMethods/types";
import type { VerifyOutcome } from "./publisher";

export type { IntegrationAuth, ResolvedToken };

// Adapters only ever see the token, so new providers and auth methods are registered here.
const authMethods = {
  github: { github_app: githubAppAuth },
} satisfies Record<GitProvider, Partial<Record<GitAuthType, AuthMethod>>>;

// The auth types some provider supports. The database can still hold others that were removed.
export type SupportedAuthType = {
  [P in GitProvider]: keyof (typeof authMethods)[P];
}[GitProvider];

const registry: Record<GitProvider, Partial<Record<GitAuthType, AuthMethod>>> = authMethods;

const methodFor = ({ provider, authType }: IntegrationAuth): AuthMethod | undefined =>
  registry[provider][authType];

const unsupported = ({ provider, authType }: IntegrationAuth): string =>
  `${authType} authentication is not supported for ${provider}`;

export const resolveToken = async (integration: IntegrationAuth): Promise<ResolvedToken> => {
  const method = methodFor(integration);
  if (!method) {
    return { ok: false, error: unsupported(integration), retryable: false };
  }

  return method.resolveToken(integration);
};

export const verifyIntegration = async (integration: IntegrationAuth): Promise<VerifyOutcome> => {
  const method = methodFor(integration);
  if (!method) {
    return { ok: false, httpStatus: null, error: unsupported(integration) };
  }

  return method.verify(integration);
};

export const availableAuthTypes = (): Record<GitProvider, SupportedAuthType[]> => {
  const entries = Object.entries(authMethods).map(([provider, methods]) => [
    provider,
    Object.entries(methods)
      .filter(([, method]) => method.isAvailable())
      .map(([authType]) => authType as SupportedAuthType),
  ]);
  return Object.fromEntries(entries) as Record<GitProvider, SupportedAuthType[]>;
};
