-- Every integration authenticates as the GitHub App. Safe for the previous release, which supports github_app.
ALTER TABLE "git_integrations" ALTER COLUMN "auth_type" SET DEFAULT 'github_app';--> statement-breakpoint
UPDATE "git_integrations" SET "auth_type" = 'github_app', "encrypted_token" = NULL WHERE "auth_type" = 'token' OR "encrypted_token" IS NOT NULL;
