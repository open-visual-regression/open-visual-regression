"use client";

import { onError, onSuccess } from "@orpc/client";
import { useServerAction } from "@orpc/react/hooks";

import { Button } from "@ovr/ui/components/button";
import { toast } from "@ovr/ui/components/toast";
import { cn } from "@ovr/ui/lib/utils";

import { useReviewRefresh } from "@/lib/orpc/useReviewRefresh";
import { serverClient } from "@/lib/router";

export type BuildApproveButtonProps = {
  buildId: string;
  approved: boolean;
};

export const BuildApproveButton = ({ buildId, approved }: BuildApproveButtonProps) => {
  const refreshReview = useReviewRefresh();

  const { execute, status } = useServerAction(serverClient.diffs.bulkCastVote, {
    interceptors: [
      onSuccess(() => refreshReview()),
      onError((err) => {
        toast.error(err.message);
      }),
    ],
  });

  const pending = status === "pending";
  const actionLabel = pending ? "approving..." : "approve all";

  return (
    <Button
      variant="outline"
      color="green"
      disabled={pending || approved}
      className={cn(
        "flex-1 md:flex-none",
        approved &&
          "disabled:bg-ovr-diff-add disabled:text-ovr-on-accent disabled:border-transparent",
      )}
      onClick={() => execute({ buildId, vote: "approve" })}
    >
      {approved ? "approved" : actionLabel}
    </Button>
  );
};
