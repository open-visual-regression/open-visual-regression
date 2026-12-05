import type { Locator, Page } from "@playwright/test";

export class BuildsSettingsPage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto("/settings/builds");
  }

  private statusChecksForm(): Locator {
    return this.page.getByRole("form", { name: "status checks" });
  }

  combineStatusChecksSwitch(): Locator {
    return this.statusChecksForm().getByRole("switch", { name: "combine status checks" });
  }

  checkNameField(): Locator {
    return this.statusChecksForm().getByRole("textbox", { name: "check name" });
  }

  saveStatusChecksButton(): Locator {
    return this.statusChecksForm().getByRole("button", { name: /save changes/i });
  }

  combinedToast(): Locator {
    return this.page.getByText("builds now report to one status check per commit");
  }

  separateToast(): Locator {
    return this.page.getByText("each project now posts its own status check");
  }
}
