import { expect, test } from "./fixtures";

test("should let an admin combine status checks under a custom name", async ({
  buildsSettingsPage,
}) => {
  await buildsSettingsPage.goto();

  await buildsSettingsPage.combineStatusChecksSwitch().click();
  await buildsSettingsPage.checkNameField().fill("Visual review");
  await buildsSettingsPage.saveStatusChecksButton().click();

  await expect(buildsSettingsPage.combinedToast()).toBeVisible();

  await buildsSettingsPage.goto();
  await expect(buildsSettingsPage.combineStatusChecksSwitch()).toBeChecked();
  await expect(buildsSettingsPage.checkNameField()).toHaveValue("Visual review");

  await buildsSettingsPage.checkNameField().fill("Open Visual Regression");
  await buildsSettingsPage.combineStatusChecksSwitch().click();
  await buildsSettingsPage.saveStatusChecksButton().click();
  await expect(buildsSettingsPage.separateToast()).toBeVisible();
});
