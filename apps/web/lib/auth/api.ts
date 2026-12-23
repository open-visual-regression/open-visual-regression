import { isAPIError } from "better-auth/api";

import { personalTokenMetadata } from "@ovr/db/repository/accessTokens";

import { auth } from "./auth";
import { PERSONAL_TOKEN_PREFIX } from "./tokens";

export type SafeAuthResult<TData> = [error: Error, data: null] | [error: null, data: TData];

export type UpdateUserInput = {
  name: string;
  headers: Headers;
};

export type ChangeEmailInput = {
  email: string;
  headers: Headers;
};

export type ChangePasswordInput = {
  currentPassword: string;
  newPassword: string;
  headers: Headers;
};

export type CreateInvitationInput = {
  email: string;
  organizationId: string;
  headers: Headers;
};

export type RemoveMemberInput = {
  email: string;
  organizationId: string;
  headers: Headers;
};

export type CancelInvitationInput = {
  invitationId: string;
  headers: Headers;
};

export type SetRoleInput = {
  userId: string;
  role: "viewer" | "reviewer" | "admin";
  headers: Headers;
};

export type UpdateOrganizationInput = {
  organizationId: string;
  name: string;
  headers: Headers;
};

export type CreateUserInput = {
  name: string;
  email: string;
  password: string;
};

export type SignInEmailInput = {
  email: string;
  password: string;
};

export type SignInInput = SignInEmailInput & {
  headers: Headers;
};

export type SignOutInput = {
  headers: Headers;
};

export type SignInTrustedProxyInput = {
  callbackURL?: string;
  headers: Headers;
};

export type AcceptInvitationInput = {
  invitationId: string;
  headers: Headers;
};

export type CreateAccessTokenInput = {
  name: string;
  userId: string;
  permissions: Record<string, string[]>;
};

export type DeleteAccessTokenInput = {
  tokenId: string;
  headers: Headers;
};

const safeAuth = async <TData>(promise: Promise<TData>): Promise<SafeAuthResult<TData>> => {
  try {
    return [null, await promise];
  } catch (error) {
    if (isAPIError(error) || error instanceof Error) {
      return [error, null];
    }

    throw error;
  }
};

export const updateUser = ({ name, headers }: UpdateUserInput) =>
  safeAuth(auth.api.updateUser({ body: { name }, headers }));

export const changeEmail = ({ email, headers }: ChangeEmailInput) =>
  safeAuth(auth.api.changeEmail({ body: { newEmail: email }, headers }));

export const changePassword = ({ currentPassword, newPassword, headers }: ChangePasswordInput) =>
  safeAuth(auth.api.changePassword({ body: { currentPassword, newPassword }, headers }));

export const createInvitation = ({ email, organizationId, headers }: CreateInvitationInput) =>
  safeAuth(auth.api.createInvitation({ body: { email, role: "member", organizationId }, headers }));

export const removeMember = ({ email, organizationId, headers }: RemoveMemberInput) =>
  safeAuth(auth.api.removeMember({ body: { memberIdOrEmail: email, organizationId }, headers }));

export const cancelInvitation = ({ invitationId, headers }: CancelInvitationInput) =>
  safeAuth(auth.api.cancelInvitation({ body: { invitationId }, headers }));

export const setRole = ({ userId, role, headers }: SetRoleInput) =>
  safeAuth(auth.api.setRole({ body: { userId, role }, headers }));

export const resetRole = async (userId: string) => {
  const { internalAdapter } = await auth.$context;
  await internalAdapter.updateUser(userId, { role: "reviewer" });
};

export const updateOrganization = ({ organizationId, name, headers }: UpdateOrganizationInput) =>
  safeAuth(auth.api.updateOrganization({ body: { organizationId, data: { name } }, headers }));

export const createUser = ({ name, email, password }: CreateUserInput) =>
  safeAuth(auth.api.createUser({ body: { name, email, password } }));

export const signInEmail = ({ email, password }: SignInEmailInput) =>
  auth.api.signInEmail({ body: { email, password }, asResponse: true });

export const signIn = ({ email, password, headers }: SignInInput) =>
  safeAuth(auth.api.signInEmail({ body: { email, password }, headers }));

export const signOut = ({ headers }: SignOutInput) => safeAuth(auth.api.signOut({ headers }));

export const signInTrustedProxy = ({ callbackURL, headers }: SignInTrustedProxyInput) =>
  auth.api.signInTrustedProxy({ query: { callbackURL }, headers, asResponse: true });

export const acceptInvitation = ({ invitationId, headers }: AcceptInvitationInput) =>
  safeAuth(auth.api.acceptInvitation({ body: { invitationId }, headers }));

export const createAccessToken = ({ name, userId, permissions }: CreateAccessTokenInput) =>
  safeAuth(
    auth.api.createApiKey({
      body: {
        name,
        prefix: PERSONAL_TOKEN_PREFIX,
        userId,
        permissions,
        metadata: personalTokenMetadata(),
      },
    }),
  );

export const deleteAccessToken = ({ tokenId, headers }: DeleteAccessTokenInput) =>
  safeAuth(auth.api.deleteApiKey({ body: { keyId: tokenId }, headers }));
