import { z } from "zod";

import type {
  BuildProcessingStatus,
  BuildReviewStatus,
  GitProvider,
  GitStatusState,
} from "@ovr/db/schema";

export type { GitStatusState };

export type BuildStatusInput = {
  processingStatus: BuildProcessingStatus;
  reviewStatus: BuildReviewStatus;
};

export type MappedStatus = {
  state: GitStatusState;
  description: string;
};

export const mapBuildStatus = ({
  processingStatus,
  reviewStatus,
}: BuildStatusInput): MappedStatus => {
  if (processingStatus === "queued" || processingStatus === "processing") {
    return { state: "pending", description: "analyzing visual changes" };
  }

  if (processingStatus === "error") {
    return { state: "error", description: "build failed to process" };
  }

  if (processingStatus === "canceled") {
    return { state: "failure", description: "build canceled" };
  }

  switch (reviewStatus) {
    case "needs_review":
      return { state: "pending", description: "visual changes need review" };
    case "rejected":
      return { state: "failure", description: "visual changes rejected" };
    case "approved":
      return { state: "success", description: "visual changes approved" };
    case "auto_approved":
      return { state: "success", description: "changes within threshold" };
    case "unchanged":
    case "not_required":
      return { state: "success", description: "no visual changes" };
  }
};

// From the status that most needs attention to the one that needs least, so a commit's combined
// status shows its worst build.
const SEVERITY: MappedStatus[] = [
  { state: "error", description: "build failed to process" },
  { state: "failure", description: "visual changes rejected" },
  { state: "failure", description: "build canceled" },
  { state: "pending", description: "visual changes need review" },
  { state: "pending", description: "analyzing visual changes" },
  { state: "success", description: "visual changes approved" },
  { state: "success", description: "changes within threshold" },
  { state: "success", description: "no visual changes" },
];

const severityOf = (status: MappedStatus): number =>
  SEVERITY.findIndex(
    ({ state, description }) => state === status.state && description === status.description,
  );

export type CommitStatusInput = {
  // Whether CI has said it finished uploading the commit's builds.
  finalized: boolean;
  builds: BuildStatusInput[];
};

export const WAITING_FOR_BUILDS: MappedStatus = {
  state: "pending",
  description: "waiting for every build to upload",
};

// One status for all of a commit's builds. It can't pass until the commit is finalized, since a
// project's build may still be on its way, but it can fail before then.
export const mapCommitStatus = ({ finalized, builds }: CommitStatusInput): MappedStatus => {
  const worst = builds
    .map(mapBuildStatus)
    .reduce<MappedStatus | undefined>(
      (current, status) =>
        current === undefined || severityOf(status) < severityOf(current) ? status : current,
      undefined,
    );

  if (!worst || (!finalized && worst.state === "success")) {
    return WAITING_FOR_BUILDS;
  }

  return worst;
};

export type AdapterConfig = {
  provider: GitProvider;
  repoIdentifier: string;
  token: string;
};

export type PublishRequest = {
  sha: string;
  state: GitStatusState;
  context: string;
  description: string;
  targetUrl: string;
};

export type HttpRequest = {
  url: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
};

export type VerifyRequest = {
  url: string;
  headers: Record<string, string>;
};

export type Adapter = {
  buildRequest: (config: AdapterConfig, request: PublishRequest) => HttpRequest;
  buildVerifyRequest: (config: AdapterConfig) => VerifyRequest;
};

export type PublishOutcome = {
  outcome: "ok" | "error";
  httpStatus?: number;
  error?: string;
  retryable: boolean;
};

const TERMINAL_STATUSES = new Set([400, 401, 403, 404, 422]);

export type VerifyOutcome = {
  ok: boolean;
  httpStatus: number | null;
  error: string | null;
};

const repoResponseSchema = z.object({
  permissions: z.object({ push: z.boolean() }).optional(),
});

export const verify = async (request: VerifyRequest): Promise<VerifyOutcome> => {
  try {
    const response = await fetch(request.url, { method: "GET", headers: request.headers });
    if (!response.ok) {
      return {
        ok: false,
        httpStatus: response.status,
        error: `provider responded with ${response.status}`,
      };
    }

    // A public repo returns 200 even with a bad token, so reachability isn't enough —
    // confirm the token has push access before we call the integration healthy.
    const parsed = repoResponseSchema.safeParse(await response.json().catch(() => null));
    if (!parsed.success || parsed.data.permissions?.push !== true) {
      return {
        ok: false,
        httpStatus: response.status,
        error: "the token cannot write commit statuses to this repository",
      };
    }

    return { ok: true, httpStatus: response.status, error: null };
  } catch (error) {
    return {
      ok: false,
      httpStatus: null,
      error: error instanceof Error ? error.message : String(error),
    };
  }
};

export const send = async (request: HttpRequest): Promise<PublishOutcome> => {
  try {
    const response = await fetch(request.url, {
      method: "POST",
      headers: { "content-type": "application/json", ...request.headers },
      body: JSON.stringify(request.body),
    });

    if (response.ok) {
      return { outcome: "ok", httpStatus: response.status, retryable: false };
    }

    return {
      outcome: "error",
      httpStatus: response.status,
      error: `provider responded with ${response.status}`,
      retryable: !TERMINAL_STATUSES.has(response.status),
    };
  } catch (error) {
    return {
      outcome: "error",
      error: error instanceof Error ? error.message : String(error),
      retryable: true,
    };
  }
};
