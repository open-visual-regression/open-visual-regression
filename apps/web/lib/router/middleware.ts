"server only";

import { createRatelimitMiddleware } from "@orpc/experimental-ratelimit";
import { MemoryRatelimiter } from "@orpc/experimental-ratelimit/memory";
import { ORPCError, os } from "@orpc/server";
import { getIP } from "better-auth/api";

import { tokenPermissionsSchema } from "@ovr/api/contracts/accessTokens";
import { dbClient } from "@ovr/db/client";
import { isPersonalTokenMetadata } from "@ovr/db/repository/accessTokens";

import { auth } from "../auth/auth";
import { type Session, type User } from "../auth/auth";
import { getAuthConfig, usesTrustedProxy } from "../auth/config";
import { canReview } from "../auth/roles";
import { getCachedSession } from "../auth/session";
import { API_KEY_PREFIX, OVR_TOKEN_PREFIXES, readBearerToken } from "../auth/tokens";
import { TRUSTED_PROXY_PROVIDER_ID } from "../auth/trustedProxy";
import { type RequestContext } from "./os";

export type OrganizationScopedContext = RequestContext & {
  organizationId: string;
};

export type UserContext = OrganizationScopedContext & {
  user: User;
};

export type AuthenticatedContext = UserContext & {
  session: Session;
};

type Caller = {
  user: User;
  organizationId: string;
};

const requireSessionIdentity = async () => {
  const sessionResult = await getCachedSession();

  if (!sessionResult?.session.activeOrganizationId) {
    throw new ORPCError("UNAUTHORIZED");
  }

  return { ...sessionResult, organizationId: sessionResult.session.activeOrganizationId };
};

const resolveSessionCaller = async (): Promise<Caller> => {
  const { user, organizationId } = await requireSessionIdentity();

  return { user, organizationId };
};

const requireActiveProxySession = async (userId: string) => {
  if (getAuthConfig().mode !== "trusted-proxy") {
    return;
  }

  const { internalAdapter } = await auth.$context;
  const [accounts, sessions] = await Promise.all([
    internalAdapter.findAccounts(userId),
    internalAdapter.listSessions(userId, { onlyActiveSessions: true }),
  ]);

  if (
    !accounts.some((account) => account.providerId === TRUSTED_PROXY_PROVIDER_ID) ||
    sessions.length === 0
  ) {
    throw new ORPCError("UNAUTHORIZED", {
      message: "this token's owner has not signed in through SSO recently",
    });
  }
};

const resolveTokenCaller = async (
  bearer: string,
  resource: string,
  action: string,
): Promise<Caller> => {
  const result = await auth.api.verifyApiKey({ body: { key: bearer } });

  if (result.error?.code === "RATE_LIMITED") {
    throw new ORPCError("TOO_MANY_REQUESTS");
  }

  if (!result.valid || !result.key) {
    throw new ORPCError("UNAUTHORIZED");
  }

  if (!isPersonalTokenMetadata(result.key.metadata)) {
    throw new ORPCError("FORBIDDEN", {
      message: "only a personal access token can be used here",
    });
  }

  const granted = tokenPermissionsSchema.safeParse(result.key.permissions).data;

  if (!granted?.[resource]?.includes(action)) {
    throw new ORPCError("FORBIDDEN", { message: `this token cannot ${action} ${resource}` });
  }

  const organization = await dbClient.organizations.getOrganization();

  if (!organization) {
    throw new ORPCError("UNAUTHORIZED");
  }

  const [owner, membership] = await Promise.all([
    dbClient.users.findById(result.key.referenceId),
    dbClient.organizations.findMembership({
      userId: result.key.referenceId,
      organizationId: organization.id,
    }),
  ]);

  if (!owner || owner.banned || !membership) {
    throw new ORPCError("UNAUTHORIZED");
  }

  await requireActiveProxySession(owner.id);

  return { user: owner, organizationId: organization.id };
};

export const unauthenticatedMiddleware = os
  .$context<RequestContext>()
  .middleware(async ({ next }) => {
    const session = await getCachedSession();

    if (session) {
      throw new ORPCError("FORBIDDEN");
    }

    return next();
  });

export const localAuthMiddleware = os.$context<RequestContext>().middleware(async ({ next }) => {
  if (usesTrustedProxy()) {
    throw new ORPCError("FORBIDDEN", { message: "this is managed by your identity provider" });
  }

  return next();
});

type ClientKeyOptions = { context: RequestContext };

const getClientKey = ({ context }: ClientKeyOptions) =>
  getIP(context.headers, auth.options) ?? "unknown";

export const signInRatelimitMiddleware = createRatelimitMiddleware<RequestContext>({
  limiter: new MemoryRatelimiter({ maxRequests: 3, window: 10_000 }),
  key: getClientKey,
});

export const trustedProxyRatelimitMiddleware = createRatelimitMiddleware<RequestContext>({
  limiter: new MemoryRatelimiter({ maxRequests: 100, window: 60_000 }),
  key: getClientKey,
});

export const authenticatedMiddleware = os
  .$context<RequestContext>()
  .middleware(async ({ next }) => next({ context: await requireSessionIdentity() }));

export const adminMiddleware = os.$context<UserContext>().middleware(async ({ context, next }) => {
  if (context.user.role !== "admin") {
    throw new ORPCError("FORBIDDEN");
  }

  return next();
});

export const reviewerMiddleware = os
  .$context<UserContext>()
  .middleware(async ({ context, next }) => {
    if (!canReview(context.user.role)) {
      throw new ORPCError("FORBIDDEN");
    }

    return next();
  });

export type ApiKeyScope =
  | { kind: "project"; projectId: string }
  | { kind: "organization"; organizationId: string };

const readApiKeyScope = (
  metadata: Record<string, unknown> | null | undefined,
): ApiKeyScope | undefined => {
  if (typeof metadata?.projectId === "string") {
    return { kind: "project", projectId: metadata.projectId };
  }

  if (typeof metadata?.organizationId === "string") {
    return { kind: "organization", organizationId: metadata.organizationId };
  }

  return undefined;
};

export const apiKeyMiddleware = os
  .$context<RequestContext>()
  .middleware(async ({ context, next }) => {
    const bearer = readBearerToken(context.headers, [API_KEY_PREFIX]);

    if (!bearer) {
      throw new ORPCError("UNAUTHORIZED");
    }

    const result = await auth.api.verifyApiKey({ body: { key: bearer } });

    if (result.error?.code === "RATE_LIMITED") {
      throw new ORPCError("TOO_MANY_REQUESTS");
    }

    if (!result.valid || !result.key) {
      throw new ORPCError("UNAUTHORIZED");
    }

    const keyScope = readApiKeyScope(result.key.metadata);

    if (!keyScope) {
      throw new ORPCError("UNAUTHORIZED");
    }

    return next({ context: { apiKey: result.key, keyScope } });
  });

export const keyOrganizationMiddleware = os
  .$context<RequestContext & { keyScope: ApiKeyScope }>()
  .middleware(async ({ context, next }) => {
    const { keyScope } = context;

    if (keyScope.kind === "organization") {
      return next({ context: { organizationId: keyScope.organizationId } });
    }

    const project = await dbClient.projects.findById(keyScope.projectId);

    if (!project) {
      throw new ORPCError("NOT_FOUND");
    }

    return next({ context: { organizationId: project.organizationId } });
  });

export const callerMiddleware = (resource: string, action: string) =>
  os.$context<RequestContext>().middleware(async ({ context, next }) => {
    const bearer = readBearerToken(context.headers, OVR_TOKEN_PREFIXES);

    const caller = bearer
      ? await resolveTokenCaller(bearer, resource, action)
      : await resolveSessionCaller();

    return next({ context: caller });
  });

type ProjectInput = { projectId: string };

export const projectMiddleware = os
  .$context<AuthenticatedContext>()
  .middleware(async ({ context, next }, input: ProjectInput) => {
    const project = await dbClient.projects.getProject({
      projectId: input.projectId,
      organizationId: context.organizationId,
    });

    if (!project) {
      throw new ORPCError("NOT_FOUND");
    }

    return next({ context: { project } });
  });

const findOrganizationBuild = async (buildId: string, organizationId: string) => {
  const build = await dbClient.builds.findById(buildId);

  if (!build) {
    throw new ORPCError("NOT_FOUND");
  }

  const project = await dbClient.projects.getProject({
    projectId: build.projectId,
    organizationId,
  });

  if (!project) {
    throw new ORPCError("NOT_FOUND");
  }

  return { build, project };
};

type BuildInput = { buildId: string };

export const organizationBuildMiddleware = os
  .$context<OrganizationScopedContext>()
  .middleware(async ({ context, next }, input: BuildInput) =>
    next({ context: await findOrganizationBuild(input.buildId, context.organizationId) }),
  );

type OptionalBuildInput = { buildId?: string };

export const optionalOrganizationBuildMiddleware = os
  .$context<OrganizationScopedContext>()
  .middleware(async ({ context, next }, input: OptionalBuildInput) => {
    const found = input.buildId
      ? await findOrganizationBuild(input.buildId, context.organizationId)
      : undefined;

    return next({ context: { build: found?.build, project: found?.project } });
  });

type DiffInput = { diffId: string };

export const organizationDiffMiddleware = os
  .$context<OrganizationScopedContext>()
  .middleware(async ({ context, next }, input: DiffInput) => {
    const diff = await dbClient.diffs.findById(input.diffId);

    if (!diff) {
      throw new ORPCError("NOT_FOUND");
    }

    const snapshot = await dbClient.snapshots.findById(diff.snapshotId);

    if (!snapshot) {
      throw new ORPCError("NOT_FOUND");
    }

    const build = await dbClient.builds.findById(snapshot.buildId);

    if (!build) {
      throw new ORPCError("NOT_FOUND");
    }

    const project = await dbClient.projects.getProject({
      projectId: build.projectId,
      organizationId: context.organizationId,
    });

    if (!project) {
      throw new ORPCError("NOT_FOUND");
    }

    return next({ context: { diff, snapshot, build, project } });
  });

type SnapshotInput = { snapshotId: string };

export const organizationSnapshotMiddleware = os
  .$context<OrganizationScopedContext>()
  .middleware(async ({ context, next }, input: SnapshotInput) => {
    const snapshot = await dbClient.snapshots.findById(input.snapshotId);

    if (!snapshot) {
      throw new ORPCError("NOT_FOUND");
    }

    const build = await dbClient.builds.findById(snapshot.buildId);

    if (!build) {
      throw new ORPCError("NOT_FOUND");
    }

    const project = await dbClient.projects.getProject({
      projectId: build.projectId,
      organizationId: context.organizationId,
    });

    if (!project) {
      throw new ORPCError("NOT_FOUND");
    }

    return next({ context: { snapshot, build, project } });
  });
