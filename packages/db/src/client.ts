import { db } from "./db";
import * as accessTokens from "./repository/accessTokens";
import * as apiKeys from "./repository/apiKeys";
import * as baselineRevisions from "./repository/baselineRevisions";
import * as baselines from "./repository/baselines";
import * as buildExtractDefaults from "./repository/buildExtractDefaults";
import * as buildMedianCaptureDurations from "./repository/buildMedianCaptureDurations";
import * as builds from "./repository/builds";
import * as buildSnapshotCounts from "./repository/buildSnapshotCounts";
import * as commitFinalizations from "./repository/commitFinalizations";
import * as dailyCaptureDurations from "./repository/dailyCaptureDurations";
import * as diffReviews from "./repository/diffReviews";
import * as diffs from "./repository/diffs";
import * as flakySnapshots from "./repository/flakySnapshots";
import * as gitIntegrations from "./repository/gitIntegrations";
import * as gitStatusPublications from "./repository/gitStatusPublications";
import * as jobState from "./repository/jobState";
import * as organizations from "./repository/organizations";
import * as projects from "./repository/projects";
import * as settings from "./repository/settings";
import * as snapshotLogs from "./repository/snapshotLogs";
import * as snapshotRetries from "./repository/snapshotRetries";
import * as snapshots from "./repository/snapshots";
import * as snapshotVariants from "./repository/snapshotVariants";
import * as stackedBuilds from "./repository/stackedBuilds";
import * as storageOutbox from "./repository/storageOutbox";
import * as users from "./repository/users";

export const dbClient = {
  organizations,
  users,
  projects,
  apiKeys,
  accessTokens,
  builds,
  buildExtractDefaults,
  stackedBuilds,
  dailyCaptureDurations,
  buildSnapshotCounts,
  buildMedianCaptureDurations,
  snapshots,
  snapshotLogs,
  snapshotRetries,
  snapshotVariants,
  flakySnapshots,
  diffs,
  diffReviews,
  baselines,
  baselineRevisions,
  storageOutbox,
  gitIntegrations,
  gitStatusPublications,
  commitFinalizations,
  jobState,
  settings,
  transaction: db.transaction.bind(db),
} as const;
