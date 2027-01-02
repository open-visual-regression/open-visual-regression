import { UnrecoverableError } from "bullmq";

import { describe, expect, test } from "../../__tests__/fixtures";
import { isFinalAttempt } from "../attempts";

describe("isFinalAttempt", () => {
  test("should be true when the job fails for good with attempts left", async ({ failJob }) => {
    const job = await failJob(new UnrecoverableError("stalled"), { attempts: 2, backoff: 60_000 });

    expect(isFinalAttempt(job)).toBe(true);
  });
});
