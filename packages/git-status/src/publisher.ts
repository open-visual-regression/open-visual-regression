import type {
  BuildProcessingStatus,
  BuildReviewStatus,
  BuildType,
  GitProvider,
  GitStatusState,
} from "@ovr/db/schema";

import type { CheckSummary } from "./checkSummary";

export type { GitStatusState };

export type BuildStatusInput = {
  processingStatus: BuildProcessingStatus;
  reviewStatus: BuildReviewStatus;
  buildType: BuildType;
};

export type MappedStatus = {
  state: GitStatusState;
  description: string;
};

type BuildDescriptions = { error: string; passed: string };

const DESCRIPTIONS: Record<BuildType, BuildDescriptions> = {
  media: { error: "build failed to process", passed: "no visible changes" },
  playwright: { error: "tests failed or couldn't be processed", passed: "tests passed" },
  storybook: { error: "build failed to process", passed: "no visible changes" },
};

const isProcessing = ({ processingStatus }: Pick<BuildStatusInput, "processingStatus">): boolean =>
  processingStatus === "queued" || processingStatus === "processing";

const ANALYZING: MappedStatus = { state: "pending", description: "analyzing changes" };

export const mapBuildStatus = (build: BuildStatusInput): MappedStatus => {
  const { processingStatus, reviewStatus, buildType } = build;

  if (isProcessing(build)) {
    return ANALYZING;
  }

  if (processingStatus === "error") {
    return { state: "error", description: DESCRIPTIONS[buildType].error };
  }

  if (processingStatus === "canceled") {
    return { state: "skipped", description: "build canceled" };
  }

  switch (reviewStatus) {
    case "needs_review":
      return { state: "pending", description: "changes need review" };
    case "rejected":
      return { state: "failure", description: "changes rejected" };
    case "approved":
      return { state: "success", description: "changes approved" };
    case "auto_approved":
    case "unchanged":
    case "not_required":
      return { state: "success", description: DESCRIPTIONS[buildType].passed };
  }
};

const STATE_SEVERITY: GitStatusState[] = ["error", "failure", "pending", "skipped", "success"];

// Breaks ties within a state, most severe first. A description missing here sorts last in its state.
const DESCRIPTION_SEVERITY = [
  "changes rejected",
  "changes need review",
  "changes approved",
  "no visible changes",
  "tests passed",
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

const isPassing = ({ state }: MappedStatus): boolean => state === "success" || state === "skipped";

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

  if (!worst || (!finalized && isPassing(worst))) {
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
  summary?: CheckSummary;
};

export type HttpRequest = {
  url: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
};

export type Adapter = {
  buildRequest: (config: AdapterConfig, request: PublishRequest) => HttpRequest;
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
