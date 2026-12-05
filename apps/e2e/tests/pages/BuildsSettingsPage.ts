import type { Locator, Page } from "@playwright/test";

export class BuildsSettingsPage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto("/settings/builds");
  }

  private statusChecksForm(): Locator {
    return this.page.getByRole("form", { name: "status checks" });
  }

  checkNameField(): Locator {
    return this.statusChecksForm().getByRole("textbox", { name: "check name" });
  }

  saveStatusChecksButton(): Locator {
    return this.statusChecksForm().getByRole("button", { name: /save changes/i });
  }

  savedToast(): Locator {
    return this.page.getByText("status check name saved");
  }
}
