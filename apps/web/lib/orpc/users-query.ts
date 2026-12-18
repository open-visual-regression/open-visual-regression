import { type UsersCursor } from "@ovr/api/contracts/users";

const USERS_PAGE_SIZE = 50;

export type UsersListFilters = {
  search?: string;
};

type UsersListInput = {
  search: string | undefined;
  limit: number;
  cursor: UsersCursor | undefined;
};

type UsersListInfiniteOptions = {
  input: (cursor: UsersCursor | undefined) => UsersListInput;
  initialPageParam: UsersCursor | undefined;
  getNextPageParam: (lastPage: { nextCursor: UsersCursor | null }) => UsersCursor | undefined;
};

export const usersListInfiniteOptions = ({
  search,
}: UsersListFilters = {}): UsersListInfiniteOptions => ({
  input: (cursor) => ({ search, limit: USERS_PAGE_SIZE, cursor }),
  initialPageParam: undefined,
  getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
});
