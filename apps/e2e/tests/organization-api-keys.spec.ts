import { randomUUID } from "node:crypto";

import { expect, test } from "./fixtures";
import { ingestStorybook } from "./support/ingest";

test("should upload to a project with an organization API key, until it's revoked", async ({
  organizationSettingsPage,
  page,
  seed,
}) => {
  const name = `org key ${randomUUID().slice(0, 8)}`;
  // Its own branch, so these uploads don't supersede other specs' builds on main.
  const branch = `e2e-org-key-${randomUUID()}`;

  await organizationSettingsPage.goto();
  const apiKey = await organizationSettingsPage.createApiKey(name);
  await expect(organizationSettingsPage.apiKeyRow(name)).toBeVisible();

  const withoutProject = await ingestStorybook({ apiKey, branch, wait: false });
  expect(withoutProject.exitCode).not.toBe(0);
  expect(withoutProject.stderr + withoutProject.stdout).toContain(
    "an organization API key needs a project",
  );

  const uploaded = await ingestStorybook({
    apiKey,
    project: seed.projectId,
    branch,
    wait: false,
  });
  expect(uploaded.exitCode, uploaded.stderr).toBe(0);
  const buildUrl = uploaded.stdout.match(/Build published: (\S+)/)?.[1];
  expect(buildUrl, uploaded.stdout).toContain(`/projects/${seed.projectId}/builds/`);

  await page.goto(buildUrl!);
  await expect(page.getByRole("status", { name: "build status" })).toBeVisible();

  await organizationSettingsPage.goto();
  await organizationSettingsPage.revokeApiKey(name);
  await expect(organizationSettingsPage.apiKeyRow(name)).toBeHidden();

  const revoked = await ingestStorybook({
    apiKey,
    project: seed.projectId,
    branch,
    wait: false,
  });
  expect(revoked.exitCode).not.toBe(0);
});
