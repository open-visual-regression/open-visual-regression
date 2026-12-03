import type { Locator, Page } from "@playwright/test";

export class OrganizationSettingsPage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto("/settings/organization");
  }

  private organizationForm(): Locator {
    return this.page.getByRole("form", { name: "organization", exact: true });
  }

  nameField(): Locator {
    return this.organizationForm().getByLabel("name", { exact: true });
  }

  saveButton(): Locator {
    return this.organizationForm().getByRole("button", { name: /save changes/i });
  }

  successToast(): Locator {
    return this.page.getByText("organization updated");
  }
}
