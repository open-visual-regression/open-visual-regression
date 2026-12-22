-- Safe for the previous release, which never writes "token". Releases before it could still store
-- one while they were being upgraded.
UPDATE "git_integrations" SET "auth_type" = 'github_app', "encrypted_token" = NULL WHERE "auth_type" = 'token' OR "encrypted_token" IS NOT NULL;--> statement-breakpoint
-- squawk-ignore renaming-object
ALTER TYPE "public"."git_auth_type" RENAME TO "git_auth_type_old";--> statement-breakpoint
CREATE TYPE "public"."git_auth_type" AS ENUM('github_app');--> statement-breakpoint
-- squawk-ignore ban-drop-default
ALTER TABLE "git_integrations" ALTER COLUMN "auth_type" DROP DEFAULT;--> statement-breakpoint
-- squawk-ignore changing-column-type
ALTER TABLE "git_integrations" ALTER COLUMN "auth_type" TYPE "public"."git_auth_type" USING "auth_type"::text::"public"."git_auth_type";--> statement-breakpoint
ALTER TABLE "git_integrations" ALTER COLUMN "auth_type" SET DEFAULT 'github_app';--> statement-breakpoint
-- squawk-ignore ban-drop-type
DROP TYPE "public"."git_auth_type_old";
