CREATE TYPE "public"."stacked_build_fallback_reason" AS ENUM('ref_not_found', 'not_stacked', 'build_failed', 'not_built');--> statement-breakpoint
CREATE TYPE "public"."stacked_build_status" AS ENUM('waiting', 'resolved');--> statement-breakpoint
CREATE TABLE "stacked_builds" (
	"build_id" uuid PRIMARY KEY NOT NULL,
	"base_branch" varchar(255) NOT NULL,
	"base_commit_shas" jsonb,
	"status" "stacked_build_status" DEFAULT 'waiting' NOT NULL,
	"fallback_reason" "stacked_build_fallback_reason",
	"compared_build_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "stacked_builds" ADD CONSTRAINT "stacked_builds_build_id_builds_id_fk" FOREIGN KEY ("build_id") REFERENCES "public"."builds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stacked_builds" ADD CONSTRAINT "stacked_builds_compared_build_id_builds_id_fk" FOREIGN KEY ("compared_build_id") REFERENCES "public"."builds"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "stacked_builds_comparedBuildId_idx" ON "stacked_builds" USING btree ("compared_build_id");