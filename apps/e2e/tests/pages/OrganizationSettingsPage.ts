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

  newApiKeyButton(): Locator {
    return this.page.getByRole("button", { name: /new api key|create first api key/i }).first();
  }

  apiKeyDialog(): Locator {
    return this.page.getByRole("dialog");
  }

  async createApiKey(name: string): Promise<string> {
    await this.newApiKeyButton().click();
    await this.apiKeyDialog().getByLabel("name").fill(name);
    await this.apiKeyDialog()
      .getByRole("button", { name: /^create$/i })
      .click();
    const key = await this.apiKeyDialog()
      .getByText(/^ovr_api_key_/)
      .textContent();
    await this.apiKeyDialog()
      .getByRole("button", { name: /^done$/i })
      .click();
    return key!.trim();
  }

  apiKeyRow(name: string): Locator {
    return this.page.getByRole("row").filter({ has: this.page.getByRole("cell", { name }) });
  }

  async revokeApiKey(name: string) {
    await this.apiKeyRow(name)
      .getByRole("button", { name: `revoke ${name}` })
      .click();
    await this.page
      .getByRole("alertdialog")
      .getByRole("button", { name: /^revoke$/i })
      .click();
  }
}
