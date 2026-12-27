import { contract as accessTokensContract } from "./accessTokens";
import { contract as accountContract } from "./account";
import { contract as apiKeysContract } from "./apiKeys";
import { contract as authContract } from "./auth";
import { contract as baselineContract } from "./baseline";
import { contract as buildsContract } from "./builds";
import { contract as commitsContract } from "./commits";
import { contract as diffsContract } from "./diffs";
import { contract as gitIntegrationsContract } from "./gitIntegrations";
import { contract as healthContract } from "./health";
import { contract as invitationsContract } from "./invitations";
import { contract as jobsContract } from "./jobs";
import { contract as organizationsContract } from "./organizations";
import { contract as projectsContract } from "./projects";
import { contract as settingsContract } from "./settings";
import { contract as setupContract } from "./setup";
import { contract as snapshotsContract } from "./snapshots";
import { contract as storageContract } from "./storage";
import { contract as storybookContract } from "./storybook";
import { contract as traceContract } from "./trace";
import { contract as trustedProxyContract } from "./trustedProxy";
import { contract as usersContract } from "./users";

export const contract = {
  auth: { ...authContract },
  trustedProxy: { ...trustedProxyContract },
  apiKeys: { ...apiKeysContract },
  health: { ...healthContract },
  setup: { ...setupContract },
  projects: { ...projectsContract },
  organizations: { ...organizationsContract },
  storage: { ...storageContract },
  storybook: { ...storybookContract },
  trace: { ...traceContract },
  baseline: { ...baselineContract },
  builds: { ...buildsContract },
  commits: { ...commitsContract },
  account: { ...accountContract },
  users: { ...usersContract },
  invitations: { ...invitationsContract },
  diffs: { ...diffsContract },
  snapshots: { ...snapshotsContract },
  gitIntegrations: { ...gitIntegrationsContract },
  accessTokens: { ...accessTokensContract },
  jobs: { ...jobsContract },
  settings: { ...settingsContract },
} as const;

export const SERVER_VERSION_HEADER = "x-ovr-version";
