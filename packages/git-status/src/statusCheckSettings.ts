import {
  storedStatusCheckSettingsSchema,
  type StatusCheckSettings,
} from "@ovr/api/contracts/settings";
import { dbClient } from "@ovr/db/client";

export const getStatusCheckSettings = async (): Promise<StatusCheckSettings> => {
  const stored = await dbClient.settings.find("status_checks");
  return storedStatusCheckSettingsSchema.parse(stored?.value);
};

export const saveStatusCheckSettings = async (
  settings: StatusCheckSettings,
  updatedBy: string,
): Promise<void> => {
  await dbClient.settings.upsert({ key: "status_checks", value: settings, updatedBy });
};
