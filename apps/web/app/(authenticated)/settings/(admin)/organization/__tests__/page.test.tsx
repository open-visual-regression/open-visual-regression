import { notFound } from "next/navigation";
import { beforeEach, vi } from "vitest";

import { DEFAULT_ANNOUNCEMENT_BANNER } from "@ovr/api/contracts/settings";
import { mocks } from "@ovr/mocks";

import { auth } from "@/lib/auth/auth";
import { serverClient } from "@/lib/router";
import { createORPCError } from "@/lib/testing/orpc";
import { describe, expect, it, render, screen } from "@/test-utils";

import SettingsOrganizationPage from "../page";

vi.mock("next/headers");
vi.mock("next/server");
vi.mock("next/navigation");
vi.mock("@/lib/auth/auth");
vi.mock("@ovr/db/client", () => ({
  dbClient: { organizations: { isMember: () => Promise.resolve(true) } },
}));
vi.mock("@/lib/router");

const mockGetSession = vi.mocked(auth.api.getSession);
const mockGetOrganization = vi.mocked(serverClient.organizations.getOne);
const mockGetAnnouncementBanner = vi.mocked(serverClient.settings.getAnnouncementBanner);
const mockListOrganizationKeys = vi.mocked(serverClient.apiKeys.listOrganizationKeys);
const mockNotFound = vi.mocked(notFound);

describe("SettingsOrganizationPage", () => {
  beforeEach(() => {
    mockGetAnnouncementBanner.mockResolvedValue([null, { banner: DEFAULT_ANNOUNCEMENT_BANNER }]);
    mockListOrganizationKeys.mockResolvedValue([null, { apiKeys: [], total: 0 }]);
  });

  it("should show the organization form prefilled with the organization name for admins", async () => {
    const organization = mocks.organization.generateOrganization({ name: "Acme Inc" });
    mockGetSession.mockResolvedValue({
      user: mocks.user.generateAuthUser({ role: "admin" }),
      session: mocks.session.generateSession(),
    });
    mockGetOrganization.mockResolvedValue([null, { organization }]);

    render(await SettingsOrganizationPage());

    expect(screen.getByRole("heading", { name: /organization/i })).toBeVisible();
    expect(screen.getByDisplayValue("Acme Inc")).toBeVisible();
  });

  it("should show a not found page for non-admins", async () => {
    mockGetSession.mockResolvedValue({
      user: mocks.user.generateAuthUser({ role: "reviewer" }),
      session: mocks.session.generateSession(),
    });

    render(await SettingsOrganizationPage());

    expect(mockNotFound).toHaveBeenCalled();
  });

  it("should show an error page when the session cannot be retrieved", async () => {
    mockGetSession.mockRejectedValue(new Error("DB connection failed"));

    await expect(SettingsOrganizationPage()).rejects.toThrow();
  });

  it("should show an error page when the organization cannot be retrieved", async () => {
    mockGetSession.mockResolvedValue({
      user: mocks.user.generateAuthUser({ role: "admin" }),
      session: mocks.session.generateSession(),
    });
    mockGetOrganization.mockResolvedValue([createORPCError("INTERNAL_SERVER_ERROR"), undefined]);

    await expect(SettingsOrganizationPage()).rejects.toThrow();
  });

  it("should show the saved announcement banner below the organization name", async () => {
    mockGetSession.mockResolvedValue({
      user: mocks.user.generateAuthUser({ role: "admin" }),
      session: mocks.session.generateSession(),
    });
    mockGetOrganization.mockResolvedValue([
      null,
      { organization: mocks.organization.generateOrganization({ name: "Acme Inc" }) },
    ]);
    mockGetAnnouncementBanner.mockResolvedValue([
      null,
      { banner: { enabled: true, message: "Upgrade complete." } },
    ]);

    render(await SettingsOrganizationPage());

    const heading = screen.getByRole("heading", { level: 2, name: "announcement banner" });
    expect(heading).toBeVisible();
    expect(screen.getByDisplayValue("Acme Inc").compareDocumentPosition(heading)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(screen.getByLabelText("message")).toHaveValue("Upgrade complete.");
    expect(screen.getByRole("switch", { name: "show banner" })).toBeChecked();
  });

  it("should show an error page when the announcement banner cannot be retrieved", async () => {
    mockGetSession.mockResolvedValue({
      user: mocks.user.generateAuthUser({ role: "admin" }),
      session: mocks.session.generateSession(),
    });
    mockGetOrganization.mockResolvedValue([
      null,
      { organization: mocks.organization.generateOrganization({ name: "Acme Inc" }) },
    ]);
    mockGetAnnouncementBanner.mockResolvedValue([
      createORPCError("INTERNAL_SERVER_ERROR"),
      undefined,
    ]);

    await expect(SettingsOrganizationPage()).rejects.toThrow();
  });

  it("should list the organization's api keys", async () => {
    mockGetSession.mockResolvedValue({
      user: mocks.user.generateAuthUser({ role: "admin" }),
      session: mocks.session.generateSession(),
    });
    mockGetOrganization.mockResolvedValue([
      null,
      { organization: mocks.organization.generateOrganization({ name: "Acme Inc" }) },
    ]);
    mockListOrganizationKeys.mockResolvedValue([
      null,
      { apiKeys: [mocks.apiKey.generateApiKey({ name: "buildkite" })], total: 1 },
    ]);

    render(await SettingsOrganizationPage());

    expect(screen.getByRole("heading", { level: 2, name: "api keys" })).toBeVisible();
    expect(screen.getByRole("cell", { name: "buildkite" })).toBeVisible();
  });

  it("should show an error page when the api keys cannot be retrieved", async () => {
    mockGetSession.mockResolvedValue({
      user: mocks.user.generateAuthUser({ role: "admin" }),
      session: mocks.session.generateSession(),
    });
    mockGetOrganization.mockResolvedValue([
      null,
      { organization: mocks.organization.generateOrganization({ name: "Acme Inc" }) },
    ]);
    mockListOrganizationKeys.mockResolvedValue([
      createORPCError("INTERNAL_SERVER_ERROR"),
      undefined,
    ]);

    await expect(SettingsOrganizationPage()).rejects.toThrow();
  });
});
