import { implement, onError, ORPCError } from "@orpc/server";
import { headers } from "next/headers";

import { contract } from "@ovr/api/contracts/contract";
import { createLogger } from "@ovr/logger";

import { hasNextDigest, isNextControlFlowError, UnexpectedError } from "@/lib/utils/errors";

const logger = createLogger("rpc");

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
      if (!(error instanceof ORPCError) && !isNextControlFlowError(error)) {
        logger.error({ err: error, path: path.join(".") }, "unexpected error");
      }
    }),
  )
  .use(async ({ next }) => {
    return next({ context: { headers: await headers() } });
  });

export type RequestContext = {
  headers: Headers;
};
