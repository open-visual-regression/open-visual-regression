CREATE TYPE "public"."snapshot_queued_reason" AS ENUM('parent_build_pending');--> statement-breakpoint
ALTER TABLE "snapshots" ADD COLUMN "queued_reason" "snapshot_queued_reason";--> statement-breakpoint
ALTER TABLE "stacked_builds" ADD COLUMN "unaffected_since_parent_target_ids" jsonb;