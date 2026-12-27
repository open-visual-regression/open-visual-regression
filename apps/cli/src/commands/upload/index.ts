import { Command } from "commander";

import { createPlaywrightCommand } from "./playwright";
import { createStorybookCommand } from "./storybook";

export const uploadCommand = new Command("upload")
  .description("Upload a build to review")
  .addCommand(createPlaywrightCommand())
  .addCommand(createStorybookCommand());
