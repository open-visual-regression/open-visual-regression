import { TEST_ADMIN } from "./constants";
import { expect, test } from "./fixtures";

test.use({ storageState: { cookies: [], origins: [] } });

test("should keep credentials out of the url when signing in before the page finishes loading", async ({
  page,
  loginPage,
}) => {
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
  await loginPage.goto();

  await loginPage.emailField().fill(TEST_ADMIN.email);
  await loginPage.passwordField().fill(TEST_ADMIN.password);
  const submission = page.waitForRequest((request) => request.isNavigationRequest());
  await loginPage.signInButton().click();

  expect(new URL((await submission).url()).search).toBe("");
});

test("should send a signed-out user to sign in and back to the page they asked for", async ({
  page,
  seed,
  loginPage,
}) => {
  const requestPath = `/projects/${seed.projectId}/settings`;

  await page.goto(requestPath);
  await expect(page).toHaveURL(`/login?callback_url=${encodeURIComponent(requestPath)}`);

  await loginPage.emailField().fill(TEST_ADMIN.email);
  await loginPage.passwordField().fill(TEST_ADMIN.password);
  await loginPage.signInButton().click();

  await expect(page).toHaveURL(requestPath);
});
