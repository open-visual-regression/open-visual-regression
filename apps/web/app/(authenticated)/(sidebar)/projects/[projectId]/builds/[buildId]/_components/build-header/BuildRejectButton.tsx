"use client";

import { onError, onSuccess } from "@orpc/client";
import { useServerAction } from "@orpc/react/hooks";

import { Button } from "@ovr/ui/components/button";
import { toast } from "@ovr/ui/components/toast";
import { cn } from "@ovr/ui/lib/utils";

import { useReviewRefresh } from "@/lib/orpc/useReviewRefresh";
import { serverClient } from "@/lib/router";

export type BuildRejectButtonProps = {
  buildId: string;
  rejected: boolean;
};

export const BuildRejectButton = ({ buildId, rejected }: BuildRejectButtonProps) => {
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
  const actionLabel = pending ? "rejecting..." : "reject all";

  return (
    <Button
      variant="outline"
      color="neutral"
      disabled={pending || rejected}
      className={cn(
        "flex-1 md:flex-none",
        rejected && "disabled:bg-ovr-red disabled:text-ovr-on-solid disabled:border-transparent",
      )}
      onClick={() => execute({ buildId, vote: "reject" })}
    >
      {rejected ? "rejected" : actionLabel}
    </Button>
  );
};
