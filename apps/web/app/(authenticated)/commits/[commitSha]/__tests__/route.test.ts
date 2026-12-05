import { describe, expect, it } from "@/test-utils";

import { GET } from "../route";

const SHA = "a".repeat(40);

describe("GET /commits/[commitSha]", () => {
  it("should redirect to the builds page filtered on the commit", async () => {
    const response = await GET(new Request(`http://localhost/commits/${SHA}`), {
      params: Promise.resolve({ commitSha: SHA }),
    });

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(`/builds?commit=${SHA}`);
  });
});
