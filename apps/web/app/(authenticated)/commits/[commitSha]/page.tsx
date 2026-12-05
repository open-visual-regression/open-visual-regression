import { redirect } from "next/navigation";

type CommitPageProps = PageProps<"/commits/[commitSha]">;

// Combined status checks link here, so the URL must stay stable.
export default async function CommitPage({ params }: CommitPageProps) {
  const { commitSha } = await params;

  redirect(`/builds?${new URLSearchParams({ commit: commitSha })}`);
}
