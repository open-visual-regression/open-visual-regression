import { Command } from "commander";

import { finalizeCommand } from "./finalize";

export const commitsCommand = new Command("commits")
  .description("Finalize a commit's builds")
  .addCommand(finalizeCommand);
