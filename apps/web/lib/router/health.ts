"use server";

import { checkReadiness } from "@/lib/health/readiness";

import { os } from "./os";

// Never checks the database or Redis: a shared outage must not restart every pod.
export const live = os.health.live.handler(() => ({ status: "ok" as const })).actionable();

export const ready = os.health.ready
  .handler(async ({ errors }) => {
    const { ready, body } = await checkReadiness();

    if (!ready) {
      throw errors.SERVICE_UNAVAILABLE({ data: body });
    }

    return body;
  })
  .actionable();
