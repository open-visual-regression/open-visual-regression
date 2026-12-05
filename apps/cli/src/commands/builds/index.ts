import { Command } from "commander";

import { cancelCommand } from "./cancel";
import { finalizeCommand } from "./finalize";
import { getCommand } from "./get";
import { listCommand } from "./list";
import { rebuildCommand } from "./rebuild";
import { createVoteCommand } from "./vote";

export const buildsCommand = new Command("builds")
  .description("View, cancel, rebuild, review and finalize builds")
  .addCommand(listCommand)
  .addCommand(getCommand)
  .addCommand(cancelCommand)
  .addCommand(rebuildCommand)
  .addCommand(finalizeCommand)
  .addCommand(createVoteCommand("approve"))
  .addCommand(createVoteCommand("reject"));
