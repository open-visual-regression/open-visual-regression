import * as accessTokens from "./accessTokens";
import * as account from "./account";
import * as apiKeys from "./apiKeys";
import * as baseline from "./baseline";
import * as builds from "./builds";
import * as commits from "./commits";
import * as diffs from "./diffs";
import * as gitIntegrations from "./gitIntegrations";
import * as health from "./health";
import * as invitations from "./invitations";
import * as jobs from "./jobs";
import * as organizations from "./organizations";
import * as projects from "./projects";
import * as settings from "./settings";
import * as setup from "./setup";
import * as snapshots from "./snapshots";
import * as storage from "./storage";
import * as storybook from "./storybook";
import * as uploadTokens from "./uploadTokens";
import * as users from "./users";

export const serverClient = {
  apiKeys,
  health,
  setup,
  projects,
  organizations,
  storage,
  storybook,
  baseline,
  builds,
  commits,
  account,
  users,
  invitations,
  diffs,
  snapshots,
  gitIntegrations,
  accessTokens,
  jobs,
  settings,
  uploadTokens,
} as const;
