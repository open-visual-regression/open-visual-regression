import { implement, onError, ORPCError, ValidationError } from "@orpc/server";
import { headers } from "next/headers";

import { contract } from "@ovr/api/contracts/contract";
import { createLogger } from "@ovr/logger";

import { hasNextDigest, isNextControlFlowError, UnexpectedError } from "@/lib/utils/errors";

const logger = createLogger("rpc");

const isExpectedError = (error: unknown) =>
  error instanceof ORPCError
    ? error.code !== "INTERNAL_SERVER_ERROR"
    : isNextControlFlowError(error);

const getValidationIssues = (error: unknown) =>
  error instanceof Error && error.cause instanceof ValidationError ? error.cause.issues : undefined;

export const os = implement(contract)
  .use(async ({ next, path }) => {
    try {
      return await next();
    } catch (error) {
      const isActionableCall = path.length === 0;

      if (!isActionableCall || error instanceof ORPCError || hasNextDigest(error)) {
        throw error;
      }

      throw new UnexpectedError(error);
    }
  })
  .use(
    onError((error, { path }) => {
      if (isExpectedError(error)) {
        return;
      }

      logger.error(
        { err: error, issues: getValidationIssues(error), path: path.join(".") },
        "unexpected error",
      );
    }),
  )
  .use(async ({ next }) => {
    return next({ context: { headers: await headers() } });
  });

export type RequestContext = {
  headers: Headers;
};
