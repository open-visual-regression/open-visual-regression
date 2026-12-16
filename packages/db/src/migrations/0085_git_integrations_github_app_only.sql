-- Token auth is gone: every integration publishes as the deployment's GitHub App.
-- Safe for the previous release, which already supports github_app integrations.
-- encrypted_token and the 'token' enum value stay until a later release, which drops them.
ALTER TABLE "git_integrations" ALTER COLUMN "auth_type" SET DEFAULT 'github_app';--> statement-breakpoint
UPDATE "git_integrations" SET "auth_type" = 'github_app', "encrypted_token" = NULL WHERE "auth_type" = 'token' OR "encrypted_token" IS NOT NULL;
