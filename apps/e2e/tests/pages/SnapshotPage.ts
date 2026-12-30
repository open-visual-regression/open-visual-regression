import type { Locator, Page } from "@playwright/test";

export class SnapshotPage {
  constructor(private readonly page: Page) {}

  async goto(snapshotId: string) {
    await this.page.goto(`/snapshots/${snapshotId}`);
  }

  images(): Locator {
    return this.page.getByRole("main").getByRole("img", { name: /snapshot of / });
  }

  buildLink(buildName: string): Locator {
    return this.page.getByRole("link", { name: buildName, exact: true });
  }

  approveButton(): Locator {
    return this.page.getByRole("button", { name: "approve", exact: true });
  }

  async expandSidebar() {
    await this.page.getByRole("button", { name: "Expand sidebar" }).click();
  }

  async openInsights() {
    await this.expandSidebar();
    await this.sidebarTabs().filter({ hasText: "Insights" }).click();
  }

  durationChart(): Locator {
    return this.page.getByRole("application", { name: "duration" });
  }

  sidebarTabs(): Locator {
    return this.page.getByRole("complementary").getByRole("tab");
  }
}
