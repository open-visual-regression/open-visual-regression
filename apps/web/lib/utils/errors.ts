"server only";

import { unstable_rethrow } from "next/navigation";

import { createLogger } from "@ovr/logger";

const logger = createLogger("page");

export const isNextControlFlowError = (error: unknown) => {
  try {
    unstable_rethrow(error);
    return false;
  } catch {
    return true;
  }
};

// An operation cancelled through an AbortSignal, as when Next abandons a render it no longer
// needs, such as the second render `next dev` does to check a page. It isn't a failure.
export const isAbortError = (error: unknown): boolean =>
  error instanceof Error && error.name === "AbortError";

export function serverError(cause: unknown, message?: string): never {
  // While prerendering, `connection()` and `headers()` reject once the shell is
  // done. Next expects those errors back, not logged as page failures.
  unstable_rethrow(cause);

  logger.error({ err: cause }, "unhandled page error");
  throw new Error(message ?? "An unexpected server error occurred");
}
