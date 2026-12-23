import { test as base } from "vitest";

import { user } from "@/lib/testing/user";

export const it = base.extend<{ user: typeof user }>({
  // eslint-disable-next-line no-empty-pattern
  user: async ({}, use) => {
    await use(user);
  },
});

export { expect, describe } from "vitest";
export * from "@testing-library/react";
