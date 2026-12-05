import { expect, test } from "./fixtures";

test("should let an admin rename the combined status check", async ({ buildsSettingsPage }) => {
  await buildsSettingsPage.goto();

  await buildsSettingsPage.checkNameField().fill("Visual review");
  await buildsSettingsPage.saveStatusChecksButton().click();
  await expect(buildsSettingsPage.savedToast()).toBeVisible();

  await buildsSettingsPage.goto();
  await expect(buildsSettingsPage.checkNameField()).toHaveValue("Visual review");

  await buildsSettingsPage.checkNameField().fill("Open Visual Regression");
  await buildsSettingsPage.saveStatusChecksButton().click();
  await expect(buildsSettingsPage.savedToast()).toBeVisible();
});
