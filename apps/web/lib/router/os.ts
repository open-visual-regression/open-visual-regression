import { implement, onError, ORPCError } from "@orpc/server";
import { headers } from "next/headers";

import { contract } from "@ovr/api/contracts/contract";
import { createLogger } from "@ovr/logger";

import { isAbortError, isNextControlFlowError } from "@/lib/utils/errors";

const logger = createLogger("rpc");

export const os = implement(contract)
  .use(
    onError((error, { path }) => {
      if (!(error instanceof ORPCError) && !isNextControlFlowError(error) && !isAbortError(error)) {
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
