import type { DiffReviewVote } from "@ovr/db/schema";
import { createCounter } from "@ovr/metrics";

export type VoteScope = "single" | "bulk";

export const reviewVotes = createCounter<{ vote: DiffReviewVote; scope: VoteScope }>(
  "ovr.review.votes",
  {
    description:
      "Approve or reject votes cast on diffs, one per diff, from a single diff or a whole build at once.",
  },
);
