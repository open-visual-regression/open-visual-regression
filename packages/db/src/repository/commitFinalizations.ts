import { db } from "../db";
import { commitFinalizations } from "../schema";

type CommitKey = {
  organizationId: string;
  commitSha: string;
};

// Finalizing a commit twice, such as from a re-run CI workflow, keeps the first time.
export const finalize = async ({ organizationId, commitSha }: CommitKey): Promise<void> => {
  await db
    .insert(commitFinalizations)
    .values({ organizationId, commitSha })
    .onConflictDoNothing({
      target: [commitFinalizations.organizationId, commitFinalizations.commitSha],
    });
};

export const find = ({ organizationId, commitSha }: CommitKey) =>
  db.query.commitFinalizations.findFirst({
    where: (commitFinalizations, { and, eq }) =>
      and(
        eq(commitFinalizations.organizationId, organizationId),
        eq(commitFinalizations.commitSha, commitSha),
      ),
  });

export type CommitFinalizationDbSchema = NonNullable<Awaited<ReturnType<typeof find>>>;
