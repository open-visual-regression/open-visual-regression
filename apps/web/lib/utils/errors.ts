"server only";

import { ORPCError } from "@orpc/server";
import { unstable_rethrow } from "next/navigation";

import { createLogger } from "@ovr/logger";

const logger = createLogger("page");

export const isNextControlFlowError = (error: unknown) => {
  if (error instanceof Error && error.name === "AbortError") {
    return true;
  }

  try {
    unstable_rethrow(error);
    return false;
  } catch {
    return true;
  }
};

/** Whether `.actionable()` throws the error, as it does for redirects, instead of returning it. */
export const hasNextDigest = (error: unknown) =>
  error instanceof Error &&
  "digest" in error &&
  typeof error.digest === "string" &&
  error.digest.startsWith("NEXT_");

const originalErrors = new WeakMap<object, unknown>();

/**
 * Lets `serverError` find the error behind the plain JSON that `.actionable()` returns. Server
 * actions send that JSON to the browser, so the original is kept out of it.
 */
export class UnexpectedError extends ORPCError<"INTERNAL_SERVER_ERROR", undefined> {
  constructor(cause: unknown) {
    super("INTERNAL_SERVER_ERROR", { message: "Internal server error", cause });
  }

  override toJSON() {
    const json = super.toJSON();
    originalErrors.set(json, this.cause);
    return json;
  }
}

const getOriginalError = (error: unknown) =>
  typeof error === "object" && error !== null && originalErrors.has(error)
    ? originalErrors.get(error)
    : error;

export const serverError: (cause: unknown, message?: string) => never = (error, message) => {
  const cause = getOriginalError(error);

  // While prerendering, `connection()` and `headers()` reject once the shell is
  // done. Next expects those errors back, not logged as page failures.
  unstable_rethrow(cause);

  logger.error({ err: cause }, "unhandled page error");
  throw new Error(message ?? "An unexpected server error occurred");
};
