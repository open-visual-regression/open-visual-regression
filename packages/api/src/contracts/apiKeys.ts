import { oc } from "@orpc/contract";
import { z } from "zod";

export const API_KEY_NAME_MAX_LENGTH = 32;

export const apiKeySchema = z.object({
  id: z.string(),
  name: z.string(),
  ownerName: z.string(),
  createdAt: z.date(),
  lastRequest: z.date().nullable(),
});

export type ApiKeySchema = z.infer<typeof apiKeySchema>;

export const createApiKeyInputSchema = z.object({
  projectId: z.string(),
  name: z.string().min(1).max(API_KEY_NAME_MAX_LENGTH),
});

export const createApiKeyOutputSchema = z.object({
  key: z.string(),
});

export const listApiKeysInputSchema = z.object({
  projectId: z.string(),
  limit: z.number().int().min(1).max(100).default(20),
  offset: z.number().int().min(0).default(0),
});

export const listApiKeysOutputSchema = z.object({
  apiKeys: z.array(apiKeySchema),
  total: z.number().int().nonnegative(),
});

export const createOrganizationApiKeyInputSchema = z.object({
  name: z.string().min(1).max(API_KEY_NAME_MAX_LENGTH),
});

export const listOrganizationApiKeysInputSchema = z.object({
  limit: z.number().int().min(1).max(100).default(20),
  offset: z.number().int().min(0).default(0),
});

export const revokeApiKeyInputSchema = z.object({
  keyId: z.string(),
});

export const contract = {
  create: oc.input(createApiKeyInputSchema).output(createApiKeyOutputSchema),
  list: oc.input(listApiKeysInputSchema).output(listApiKeysOutputSchema),
  // Organization keys can upload to any project in the organization.
  createOrganizationKey: oc
    .input(createOrganizationApiKeyInputSchema)
    .output(createApiKeyOutputSchema),
  listOrganizationKeys: oc
    .input(listOrganizationApiKeysInputSchema)
    .output(listApiKeysOutputSchema),
  revoke: oc.input(revokeApiKeyInputSchema),
} as const;
