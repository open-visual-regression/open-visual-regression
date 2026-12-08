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

const isProcessing = ({ processingStatus }: BuildStatusInput): boolean =>
  processingStatus === "queued" || processingStatus === "processing";

const ANALYZING: MappedStatus = { state: "pending", description: "analyzing visual changes" };

export const mapBuildStatus = (build: BuildStatusInput): MappedStatus => {
  const { processingStatus, reviewStatus } = build;

  if (isProcessing(build)) {
    return ANALYZING;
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
    case "unchanged":
    case "not_required":
      return { state: "success", description: "no visible changes" };
  }
};

const STATE_SEVERITY: GitStatusState[] = ["error", "failure", "pending", "success"];

// Breaks ties within a state, most severe first. A description missing here sorts last in its state.
const DESCRIPTION_SEVERITY = [
  "visual changes rejected",
  "build canceled",
  "visual changes need review",
  "visual changes approved",
  "no visible changes",
];

const descriptionSeverity = (description: string): number => {
  const index = DESCRIPTION_SEVERITY.indexOf(description);
  return index === -1 ? DESCRIPTION_SEVERITY.length : index;
};

const isMoreSevere = (status: MappedStatus, than: MappedStatus): boolean => {
  const byState = STATE_SEVERITY.indexOf(status.state) - STATE_SEVERITY.indexOf(than.state);
  return byState === 0
    ? descriptionSeverity(status.description) < descriptionSeverity(than.description)
    : byState < 0;
};

export const worstStatus = (statuses: MappedStatus[]): MappedStatus | undefined =>
  statuses.reduce<MappedStatus | undefined>(
    (worst, status) => (worst === undefined || isMoreSevere(status, worst) ? status : worst),
    undefined,
  );

export type CommitStatusInput = {
  finalized: boolean;
  builds: BuildStatusInput[];
};

export const WAITING_FOR_BUILDS: MappedStatus = {
  state: "pending",
  description: "waiting for every build to upload",
};

// Waits for every build to finish processing. Can't pass until the commit is finalized, but can fail before then.
export const mapCommitStatus = ({ finalized, builds }: CommitStatusInput): MappedStatus => {
  if (builds.some(isProcessing)) {
    return ANALYZING;
  }

  const worst = worstStatus(builds.map(mapBuildStatus));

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
