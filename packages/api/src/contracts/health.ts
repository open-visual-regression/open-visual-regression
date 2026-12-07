import { oc } from "@orpc/contract";
import { z } from "zod";

const dependencyStatusSchema = z.enum(["ok", "error"]);

export const livenessOutputSchema = z.object({
  status: z.literal("ok"),
});

export const readinessOutputSchema = z.object({
  // "degraded" reports a dependency that is down but doesn't fail the probe: see readiness.
  status: z.enum(["ok", "degraded"]),
  checks: z.object({
    redis: dependencyStatusSchema,
    database: dependencyStatusSchema,
  }),
});

export const livenessContract = oc.route({ method: "GET" }).output(livenessOutputSchema);

// 503 until the database and Redis have both answered once, so a pod that can't reach
// them never takes traffic. After that it stays 200 and reports outages in `checks`.
export const readinessContract = oc
  .route({ method: "GET" })
  .errors({
    SERVICE_UNAVAILABLE: { status: 503, data: readinessOutputSchema },
  })
  .output(readinessOutputSchema);

export const contract = {
  live: livenessContract,
  ready: readinessContract,
} as const;
