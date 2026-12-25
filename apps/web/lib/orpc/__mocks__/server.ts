import { createTanstackQueryUtils } from "@orpc/tanstack-query";
import { vi } from "vitest";

import type { orpcServerClient as OrpcServerClient } from "../server";

type PartialClient<T> = { [K in keyof T]?: Partial<T[K]> };

export const orpcServerClient = {
  builds: {
    getOne: vi.fn(),
    list: vi.fn(),
    listStatuses: vi.fn(),
    listBranches: vi.fn(),
    listAuthors: vi.fn(),
    listCommitShas: vi.fn(),
    getThroughput: vi.fn(),
  },
  projects: {
    getOne: vi.fn(),
    list: vi.fn(),
  },
  snapshots: {
    getOne: vi.fn(),
    list: vi.fn(),
    listFlaky: vi.fn(),
    listSlowest: vi.fn(),
    listStatuses: vi.fn(),
    listBrowsers: vi.fn(),
    listViewports: vi.fn(),
    listFlags: vi.fn(),
    getThroughput: vi.fn(),
    getCaptureDurations: vi.fn(),
  },
  users: {
    list: vi.fn(),
  },
} satisfies PartialClient<typeof OrpcServerClient>;

export const orpcServer = createTanstackQueryUtils(orpcServerClient);
