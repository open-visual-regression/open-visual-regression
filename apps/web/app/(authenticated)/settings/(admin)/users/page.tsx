import { dehydrate, HydrationBoundary, noop } from "@tanstack/react-query";
import { notFound } from "next/navigation";

import { usesTrustedProxy } from "@/lib/auth/config";
import { getCachedSession } from "@/lib/auth/session";
import { getQueryClient } from "@/lib/orpc/query-client";
import { orpcServer } from "@/lib/orpc/server";
import { usersListInfiniteOptions } from "@/lib/orpc/users-query";
import { verifyRole } from "@/lib/utils/authorization";
import { serverError } from "@/lib/utils/errors";

import { UsersSection } from "./_components/users-section/UsersSection";

export type SettingsUsersPageProps = {
  searchParams: Promise<{ search?: string }>;
};

export default async function SettingsUsersPage({ searchParams }: SettingsUsersPageProps) {
  const verifyRoleResult = await verifyRole("admin");

  if (verifyRoleResult.status === "error") {
    serverError(verifyRoleResult.error);
  }

  if (!verifyRoleResult.data) {
    notFound();
  }

  const { search } = await searchParams;

  const queryClient = getQueryClient();

  const [session] = await Promise.all([
    getCachedSession(),
    queryClient
      .infiniteQuery(orpcServer.users.list.infiniteOptions(usersListInfiniteOptions({ search })))
      .catch(noop),
  ]);

  if (!session) {
    serverError("session missing on the users page");
  }

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <UsersSection currentUserId={session.user.id} search={search} readOnly={usesTrustedProxy()} />
    </HydrationBoundary>
  );
}
