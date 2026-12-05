import { redirect } from "next/navigation";
import { vi } from "vitest";

import { describe, expect, it } from "@/test-utils";

import CommitPage from "../page";

vi.mock("next/navigation");

const SHA = "a".repeat(40);

describe("CommitPage", () => {
  it("should redirect to the builds page filtered on the commit", async () => {
    await CommitPage({
      params: Promise.resolve({ commitSha: SHA }),
      searchParams: Promise.resolve({}),
    });

    expect(vi.mocked(redirect)).toHaveBeenCalledWith(`/builds?commit=${SHA}`);
  });
});
