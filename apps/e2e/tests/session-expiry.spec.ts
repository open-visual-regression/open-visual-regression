import { expect, test } from "./fixtures";

test("should ask for sign in when following a link after the session has ended", async ({
  page,
  context,
  overviewPage,
  sidebar,
}) => {
  await overviewPage.goto();
  await expect(sidebar.projectsLink()).toBeVisible();

  const cookies = await context.cookies();
  await context.clearCookies({ name: /session_data/ });
  await context.addCookies(
    cookies
      .filter(({ name }) => name.endsWith("session_token"))
      .map((cookie) => ({ ...cookie, value: "ended" })),
  );
  await sidebar.projectsLink().click();

  await expect(page).toHaveURL(`/login?callback_url=${encodeURIComponent("/projects")}`);
});
