CREATE TYPE "public"."build_comparison_fallback_reason" AS ENUM('ref_not_found', 'not_stacked', 'build_failed', 'not_built');--> statement-breakpoint
CREATE TYPE "public"."build_comparison_status" AS ENUM('waiting', 'resolved');--> statement-breakpoint
CREATE TABLE "build_comparisons" (
	"build_id" uuid PRIMARY KEY NOT NULL,
	"base_branch" varchar(255) NOT NULL,
	"base_commit_shas" jsonb,
	"status" "build_comparison_status" DEFAULT 'waiting' NOT NULL,
	"fallback_reason" "build_comparison_fallback_reason",
	"comparison_build_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "build_comparisons" ADD CONSTRAINT "build_comparisons_build_id_builds_id_fk" FOREIGN KEY ("build_id") REFERENCES "public"."builds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "build_comparisons" ADD CONSTRAINT "build_comparisons_comparison_build_id_builds_id_fk" FOREIGN KEY ("comparison_build_id") REFERENCES "public"."builds"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "build_comparisons_comparisonBuildId_idx" ON "build_comparisons" USING btree ("comparison_build_id");